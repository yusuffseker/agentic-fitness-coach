from datetime import date, timedelta
import json
import logging
from typing import Any

from google.genai import types
from supabase import Client

from app.agents.llm import (
    LLMUpstreamError,
    get_gemini_client,
    get_gemini_model_name,
    raise_mapped_gemini_error,
)

logger = logging.getLogger(__name__)

MEMORY_SUMMARIZER_SYSTEM_INSTRUCTION = """You are a weekly athlete memory summarizer for the Agentic Fitness Coach application.
Your job is to distill the user's real 7-day fitness and nutrition data (plus their previous weekly summary, if any) into a concise, high-signal Turkish Markdown memory document that the AI Coach will read in future conversations.

Strict rules:
1. Write ONLY clean Turkish Markdown (no code fences around the whole output, no preamble or closing chatter).
2. Keep the total length concise: approximately 250–350 words maximum. No filler, no generic motivation clichés.
3. Use EXACTLY these five headings in this order:
   - `## Haftalık Özet`
   - `### Beslenme Durumu`
   - `### Antrenman Durumu`
   - `### Trend & Dikkat Edilecekler`
   - `### Gelecek Hafta Odağı`
4. Never fabricate workouts, exercises, sets, foods, calories, or progress. Rely ONLY on the JSON data provided.
   - If nutrition logs are missing or very sparse (e.g. 0–2 logged days), state honestly that "bu hafta kayıt yetersiz" and report only what exists.
   - If no workouts were logged in the 7-day window, state honestly that no workouts were recorded this week and do not invent exercises or weights.
5. Under `### Beslenme Durumu`, compare average daily calories and protein (across logged days) against the user's profile targets if targets exist.
6. Under `### Antrenman Durumu`, summarize completed sessions, total volume, and notable exercise weights/reps/RIR.
7. Under `### Trend & Dikkat Edilecekler`, compare with `previous_active_memory` if present; otherwise write a brief baseline note.
8. Under `### Gelecek Hafta Odağı`, provide 2–3 concrete, actionable bullet points.
"""


def _extract_text(response: Any) -> str:
    text = getattr(response, "text", None)
    if isinstance(text, str) and text.strip():
        return text.strip()

    candidates = getattr(response, "candidates", None) or []
    parts_text: list[str] = []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        for part in getattr(content, "parts", None) or []:
            part_text = getattr(part, "text", None)
            if isinstance(part_text, str) and part_text.strip():
                parts_text.append(part_text.strip())
    return "\n".join(parts_text).strip()


def _strip_outer_markdown_fence(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 3 and lines[-1].strip() == "```":
            return "\n".join(lines[1:-1]).strip()
    return cleaned


def _collect_weekly_snapshot(
    client: Client,
    user_id: str,
    period_start: date,
    period_end: date,
) -> dict[str, Any]:
    start_iso = period_start.isoformat()
    end_iso = period_end.isoformat()

    # 1. User profile
    profile_res = (
        client.table("profiles")
        .select(
            "display_name, height_cm, weight_kg, goal, "
            "daily_calorie_target, daily_protein_target"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )
    profile_rows = getattr(profile_res, "data", None) or []
    raw_profile = profile_rows[0] if profile_rows else None
    profile_data = (
        {
            "display_name": raw_profile.get("display_name"),
            "height_cm": float(raw_profile["height_cm"])
            if raw_profile.get("height_cm") is not None
            else None,
            "weight_kg": float(raw_profile["weight_kg"])
            if raw_profile.get("weight_kg") is not None
            else None,
            "goal": raw_profile.get("goal"),
            "daily_calorie_target": raw_profile.get("daily_calorie_target"),
            "daily_protein_target": raw_profile.get("daily_protein_target"),
        }
        if raw_profile
        else None
    )

    # 2. Last 7 days food_logs
    food_res = (
        client.table("food_logs")
        .select("log_date, calories, protein_g, carbs_g, fat_g")
        .eq("user_id", user_id)
        .gte("log_date", start_iso)
        .lte("log_date", end_iso)
        .order("log_date")
        .execute()
    )
    food_rows = getattr(food_res, "data", None) or []

    daily_nutrition: dict[str, dict[str, Any]] = {}
    for row in food_rows:
        log_date = str(row["log_date"])
        bucket = daily_nutrition.setdefault(
            log_date,
            {
                "log_date": log_date,
                "calories": 0,
                "protein_g": 0.0,
                "carbs_g": 0.0,
                "fat_g": 0.0,
                "entries": 0,
            },
        )
        bucket["calories"] += int(row.get("calories") or 0)
        bucket["protein_g"] = round(
            bucket["protein_g"] + float(row.get("protein_g") or 0), 1
        )
        bucket["carbs_g"] = round(
            bucket["carbs_g"] + float(row.get("carbs_g") or 0), 1
        )
        bucket["fat_g"] = round(
            bucket["fat_g"] + float(row.get("fat_g") or 0), 1
        )
        bucket["entries"] += 1

    daily_list = list(daily_nutrition.values())
    logged_days = len(daily_list)
    averages = (
        {
            "avg_calories": round(
                sum(d["calories"] for d in daily_list) / logged_days
            ),
            "avg_protein_g": round(
                sum(d["protein_g"] for d in daily_list) / logged_days, 1
            ),
            "avg_carbs_g": round(
                sum(d["carbs_g"] for d in daily_list) / logged_days, 1
            ),
            "avg_fat_g": round(
                sum(d["fat_g"] for d in daily_list) / logged_days, 1
            ),
        }
        if logged_days > 0
        else None
    )

    # 3. Last 7 days workout_sessions + workout_sets
    workouts_res = (
        client.table("workout_sessions")
        .select(
            "id, title, workout_date, notes, "
            "workout_sets("
            "exercise_id, set_number, weight_kg, reps, rir, "
            "exercises(name, muscle_group)"
            ")"
        )
        .eq("user_id", user_id)
        .gte("workout_date", start_iso)
        .lte("workout_date", end_iso)
        .order("workout_date")
        .execute()
    )
    workout_rows = getattr(workouts_res, "data", None) or []

    sessions_summary: list[dict[str, Any]] = []
    total_week_sets = 0
    total_week_volume = 0.0
    exercise_highlights: dict[str, dict[str, Any]] = {}

    for session in workout_rows:
        raw_sets = session.get("workout_sets") or []
        session_volume = 0.0
        session_exercises: list[str] = []

        for s in raw_sets:
            ex = s.get("exercises") or {}
            ex_name = ex.get("name") or "Unknown Exercise"
            if ex_name not in session_exercises:
                session_exercises.append(ex_name)

            weight = (
                float(s["weight_kg"]) if s.get("weight_kg") is not None else None
            )
            reps = int(s.get("reps") or 0)
            rir = float(s["rir"]) if s.get("rir") is not None else None

            if weight is not None:
                session_volume += weight * reps

            prev_best = exercise_highlights.get(ex_name)
            score = (weight or 0.0, reps)
            if prev_best is None or score > (
                prev_best["top_weight_kg"] or 0.0,
                prev_best["top_reps"],
            ):
                exercise_highlights[ex_name] = {
                    "exercise_name": ex_name,
                    "muscle_group": ex.get("muscle_group"),
                    "top_weight_kg": weight,
                    "top_reps": reps,
                    "rir": rir,
                    "total_sets": (prev_best["total_sets"] if prev_best else 0) + 1,
                }
            else:
                prev_best["total_sets"] += 1

        total_week_sets += len(raw_sets)
        total_week_volume += session_volume
        sessions_summary.append(
            {
                "workout_date": session["workout_date"],
                "title": session["title"],
                "total_sets": len(raw_sets),
                "total_volume_kg": round(session_volume, 1),
                "exercises": session_exercises,
                "notes": session.get("notes"),
            }
        )

    # 4. Previous active athlete memory
    prev_memory_res = (
        client.table("athlete_memories")
        .select("period_start, period_end, summary_markdown, created_at")
        .eq("user_id", user_id)
        .eq("is_active", True)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    prev_memory_rows = getattr(prev_memory_res, "data", None) or []
    prev_memory = prev_memory_rows[0] if prev_memory_rows else None

    return {
        "period": {
            "period_start": start_iso,
            "period_end": end_iso,
            "days": 7,
        },
        "profile": profile_data,
        "nutrition_last_7_days": {
            "logged_days_count": logged_days,
            "total_entries": len(food_rows),
            "averages_on_logged_days": averages,
            "daily_totals": daily_list,
        },
        "workouts_last_7_days": {
            "session_count": len(sessions_summary),
            "total_sets": total_week_sets,
            "total_volume_kg": round(total_week_volume, 1),
            "sessions": sessions_summary,
            "exercise_highlights": list(exercise_highlights.values())[:12],
        },
        "previous_active_memory": prev_memory,
    }


def generate_weekly_athlete_memory(
    *,
    supabase_client: Client,
    user_id: str,
) -> dict[str, Any]:
    """Collect the user's last 7 days of data, synthesize Turkish Markdown via Gemini, and persist as active memory."""
    period_end = date.today()
    period_start = period_end - timedelta(days=6)

    snapshot = _collect_weekly_snapshot(
        supabase_client,
        user_id,
        period_start,
        period_end,
    )

    gemini_client = get_gemini_client()
    model_name = get_gemini_model_name()

    user_prompt = (
        "Generate the weekly Turkish Markdown athlete memory strictly from this JSON snapshot:\n"
        f"{json.dumps(snapshot, ensure_ascii=False)}"
    )

    config = types.GenerateContentConfig(
        system_instruction=MEMORY_SUMMARIZER_SYSTEM_INSTRUCTION,
        temperature=0.3,
    )

    try:
        response = gemini_client.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=config,
        )
    except Exception as exc:
        raise_mapped_gemini_error(exc, model_name)

    summary_markdown = _strip_outer_markdown_fence(_extract_text(response))
    if not summary_markdown:
        logger.error(
            "Memory summarizer received empty text from Gemini (model=%s, user_id=%s)",
            model_name,
            user_id,
        )
        raise LLMUpstreamError("AI service returned an empty weekly summary.")

    # Deactivate previous active memories before inserting the new active summary.
    (
        supabase_client.table("athlete_memories")
        .update({"is_active": False})
        .eq("user_id", user_id)
        .eq("is_active", True)
        .execute()
    )

    insert_res = (
        supabase_client.table("athlete_memories")
        .insert(
            {
                "user_id": user_id,
                "summary_markdown": summary_markdown,
                "period_start": period_start.isoformat(),
                "period_end": period_end.isoformat(),
                "is_active": True,
            }
        )
        .execute()
    )
    inserted_rows = getattr(insert_res, "data", None) or []
    if not inserted_rows:
        raise RuntimeError(
            "Weekly athlete memory was inserted but no row was returned."
        )

    return inserted_rows[0]
