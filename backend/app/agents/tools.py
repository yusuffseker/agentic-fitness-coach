from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
import logging
from typing import Any

from google.genai import types
from supabase import Client

logger = logging.getLogger(__name__)

ToolHandler = Callable[[dict[str, Any]], dict[str, Any]]


@dataclass(frozen=True)
class UserToolBundle:
    gemini_tool: types.Tool
    handlers: dict[str, ToolHandler]


def _clamp_int(value: Any, default: int, minimum: int, maximum: int) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, parsed))


def build_user_tools(client: Client, user_id: str) -> UserToolBundle:
    """Bind read-only Supabase tools to the verified per-request user client and user_id."""

    def get_user_profile(_args: dict[str, Any]) -> dict[str, Any]:
        response = (
            client.table("profiles")
            .select(
                "display_name, height_cm, weight_kg, goal, "
                "daily_calorie_target, daily_protein_target, updated_at"
            )
            .eq("id", user_id)
            .limit(1)
            .execute()
        )
        rows = getattr(response, "data", None) or []
        if not rows:
            return {"has_profile": False, "profile": None}

        row = rows[0]
        return {
            "has_profile": True,
            "profile": {
                "display_name": row.get("display_name"),
                "height_cm": float(row["height_cm"])
                if row.get("height_cm") is not None
                else None,
                "weight_kg": float(row["weight_kg"])
                if row.get("weight_kg") is not None
                else None,
                "goal": row.get("goal"),
                "daily_calorie_target": row.get("daily_calorie_target"),
                "daily_protein_target": row.get("daily_protein_target"),
                "updated_at": row.get("updated_at"),
            },
        }

    def get_recent_nutrition(args: dict[str, Any]) -> dict[str, Any]:
        days = _clamp_int(args.get("days"), default=7, minimum=1, maximum=14)
        today = date.today()
        start_date = today - timedelta(days=days - 1)

        response = (
            client.table("food_logs")
            .select(
                "log_date, meal_type, food_name, calories, "
                "protein_g, carbs_g, fat_g, source, created_at"
            )
            .eq("user_id", user_id)
            .gte("log_date", start_date.isoformat())
            .lte("log_date", today.isoformat())
            .order("log_date", desc=True)
            .order("created_at", desc=True)
            .execute()
        )
        rows = getattr(response, "data", None) or []

        daily_map: dict[str, dict[str, Any]] = {}
        recent_logs: list[dict[str, Any]] = []

        for row in rows:
            log_date = str(row["log_date"])
            cal = int(row.get("calories") or 0)
            protein = round(float(row.get("protein_g") or 0), 1)
            carbs = round(float(row.get("carbs_g") or 0), 1)
            fat = round(float(row.get("fat_g") or 0), 1)

            bucket = daily_map.setdefault(
                log_date,
                {
                    "log_date": log_date,
                    "calories": 0,
                    "protein_g": 0.0,
                    "carbs_g": 0.0,
                    "fat_g": 0.0,
                    "log_count": 0,
                },
            )
            bucket["calories"] += cal
            bucket["protein_g"] = round(bucket["protein_g"] + protein, 1)
            bucket["carbs_g"] = round(bucket["carbs_g"] + carbs, 1)
            bucket["fat_g"] = round(bucket["fat_g"] + fat, 1)
            bucket["log_count"] += 1

            if len(recent_logs) < 30:
                recent_logs.append(
                    {
                        "log_date": log_date,
                        "meal_type": row.get("meal_type"),
                        "food_name": row.get("food_name"),
                        "calories": cal,
                        "protein_g": protein,
                        "carbs_g": carbs,
                        "fat_g": fat,
                        "source": row.get("source"),
                    }
                )

        daily_summaries = sorted(
            daily_map.values(),
            key=lambda item: item["log_date"],
            reverse=True,
        )
        today_iso = today.isoformat()
        today_totals = daily_map.get(
            today_iso,
            {
                "log_date": today_iso,
                "calories": 0,
                "protein_g": 0.0,
                "carbs_g": 0.0,
                "fat_g": 0.0,
                "log_count": 0,
            },
        )

        return {
            "today_date": today_iso,
            "days_requested": days,
            "start_date": start_date.isoformat(),
            "today_totals": today_totals,
            "daily_summaries": daily_summaries,
            "recent_logs": recent_logs,
        }

    def get_recent_workouts(args: dict[str, Any]) -> dict[str, Any]:
        limit = _clamp_int(args.get("limit"), default=5, minimum=1, maximum=10)

        response = (
            client.table("workout_sessions")
            .select(
                "id, title, workout_date, notes, created_at, "
                "workout_sets("
                "exercise_id, set_number, weight_kg, reps, rir, notes, "
                "exercises(name, muscle_group, equipment)"
                ")"
            )
            .eq("user_id", user_id)
            .order("workout_date", desc=True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        rows = getattr(response, "data", None) or []

        sessions: list[dict[str, Any]] = []
        for row in rows:
            raw_sets = row.get("workout_sets") or []
            grouped: dict[str, dict[str, Any]] = {}
            total_volume = 0.0

            for item in raw_sets:
                eid = str(item["exercise_id"])
                ex = item.get("exercises") or {}
                if eid not in grouped:
                    grouped[eid] = {
                        "exercise_name": ex.get("name") or "Unknown Exercise",
                        "muscle_group": ex.get("muscle_group"),
                        "equipment": ex.get("equipment"),
                        "sets": [],
                    }

                weight = (
                    float(item["weight_kg"])
                    if item.get("weight_kg") is not None
                    else None
                )
                reps = int(item.get("reps") or 0)
                if weight is not None:
                    total_volume += weight * reps

                grouped[eid]["sets"].append(
                    {
                        "set_number": int(item.get("set_number") or 0),
                        "weight_kg": weight,
                        "reps": reps,
                        "rir": float(item["rir"])
                        if item.get("rir") is not None
                        else None,
                    }
                )

            exercises_list = []
            for ex_group in grouped.values():
                ex_group["sets"].sort(key=lambda s: s["set_number"])
                exercises_list.append(ex_group)

            sessions.append(
                {
                    "workout_date": row["workout_date"],
                    "title": row["title"],
                    "notes": row.get("notes"),
                    "total_sets": len(raw_sets),
                    "total_volume_kg": round(total_volume, 2),
                    "exercises": exercises_list,
                }
            )

        return {
            "limit_requested": limit,
            "session_count": len(sessions),
            "sessions": sessions,
        }

    def get_active_athlete_memory(_args: dict[str, Any]) -> dict[str, Any]:
        response = (
            client.table("athlete_memories")
            .select("summary_markdown, period_start, period_end, created_at")
            .eq("user_id", user_id)
            .eq("is_active", True)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        rows = getattr(response, "data", None) or []
        if not rows:
            return {
                "has_memory": False,
                "summary_markdown": None,
                "message": "No active weekly athlete memory summary exists yet.",
            }

        row = rows[0]
        return {
            "has_memory": True,
            "period_start": row.get("period_start"),
            "period_end": row.get("period_end"),
            "created_at": row.get("created_at"),
            "summary_markdown": row.get("summary_markdown"),
        }

    declarations = [
        types.FunctionDeclaration(
            name="get_user_profile",
            description=(
                "Fetch the authenticated user's profile including display name, "
                "height_cm, weight_kg, goal, daily_calorie_target, and daily_protein_target."
            ),
            parameters=types.Schema(type=types.Type.OBJECT, properties={}),
        ),
        types.FunctionDeclaration(
            name="get_recent_nutrition",
            description=(
                "Fetch the authenticated user's daily nutrition totals (calories, protein, carbs, fat) "
                "and recent food logs for the last N days (clamped to 1-14, default 7)."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "days": types.Schema(
                        type=types.Type.INTEGER,
                        description="Number of recent days to inspect (between 1 and 14, default 7).",
                    )
                },
            ),
        ),
        types.FunctionDeclaration(
            name="get_recent_workouts",
            description=(
                "Fetch the authenticated user's most recent workout sessions including date, title, "
                "exercises, set numbers, weight_kg, reps, RIR, and total volume (clamped to 1-10, default 5)."
            ),
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "limit": types.Schema(
                        type=types.Type.INTEGER,
                        description="Number of recent workout sessions to inspect (between 1 and 10, default 5).",
                    )
                },
            ),
        ),
        types.FunctionDeclaration(
            name="get_active_athlete_memory",
            description=(
                "Fetch the authenticated user's latest active weekly athlete Markdown memory summary, "
                "if one exists."
            ),
            parameters=types.Schema(type=types.Type.OBJECT, properties={}),
        ),
    ]

    handlers: dict[str, ToolHandler] = {
        "get_user_profile": get_user_profile,
        "get_recent_nutrition": get_recent_nutrition,
        "get_recent_workouts": get_recent_workouts,
        "get_active_athlete_memory": get_active_athlete_memory,
    }

    return UserToolBundle(
        gemini_tool=types.Tool(function_declarations=declarations),
        handlers=handlers,
    )
