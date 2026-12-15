from datetime import date
import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from supabase import Client

from app.core.auth import (
    AuthenticatedUser,
    get_current_user,
    get_user_supabase_client,
)
from app.schemas.workout import WorkoutSessionCreate, WorkoutSetCreate

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/workouts", tags=["workouts"])

SESSION_LIST_SELECT = (
    "id, user_id, template_id, title, workout_date, notes, created_at, "
    "workout_sets(id, exercise_id, weight_kg, reps)"
)

SESSION_DETAIL_SELECT = (
    "id, user_id, template_id, title, workout_date, notes, created_at, "
    "workout_sets("
    "id, exercise_id, set_number, weight_kg, reps, rir, notes, created_at, "
    "exercises(id, name, muscle_group, equipment)"
    ")"
)


def _compute_session_metrics(raw_sets: list[dict[str, Any]]) -> dict[str, Any]:
    total_sets = len(raw_sets)
    exercise_ids = {
        str(item["exercise_id"])
        for item in raw_sets
        if item.get("exercise_id") is not None
    }
    total_volume = 0.0
    for item in raw_sets:
        weight = item.get("weight_kg")
        reps = item.get("reps")
        if weight is not None and reps is not None:
            total_volume += float(weight) * int(reps)

    return {
        "total_sets": total_sets,
        "exercise_count": len(exercise_ids),
        "total_volume_kg": round(total_volume, 2),
    }


def _serialize_session_summary(row: dict[str, Any]) -> dict[str, Any]:
    raw_sets = row.get("workout_sets") or []
    metrics = _compute_session_metrics(raw_sets)

    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "template_id": row.get("template_id"),
        "title": row["title"],
        "workout_date": row["workout_date"],
        "notes": row.get("notes"),
        "created_at": row.get("created_at"),
        **metrics,
    }


def _serialize_session_detail(row: dict[str, Any]) -> dict[str, Any]:
    raw_sets = row.get("workout_sets") or []
    metrics = _compute_session_metrics(raw_sets)

    exercise_order: dict[str, int] = {}
    for item in raw_sets:
        eid = str(item["exercise_id"])
        if eid not in exercise_order:
            exercise_order[eid] = len(exercise_order)

    sorted_sets = sorted(
        raw_sets,
        key=lambda item: (
            exercise_order.get(str(item["exercise_id"]), 0),
            item.get("set_number", 0),
            str(item.get("id", "")),
        ),
    )

    sets: list[dict[str, Any]] = []
    for item in sorted_sets:
        exercise = item.get("exercises") or {}
        sets.append(
            {
                "id": item["id"],
                "exercise_id": item["exercise_id"],
                "set_number": item["set_number"],
                "weight_kg": float(item["weight_kg"])
                if item.get("weight_kg") is not None
                else None,
                "reps": item["reps"],
                "rir": float(item["rir"])
                if item.get("rir") is not None
                else None,
                "notes": item.get("notes"),
                "created_at": item.get("created_at"),
                "exercise_name": exercise.get("name"),
                "muscle_group": exercise.get("muscle_group"),
                "equipment": exercise.get("equipment"),
            }
        )

    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "template_id": row.get("template_id"),
        "title": row["title"],
        "workout_date": row["workout_date"],
        "notes": row.get("notes"),
        "created_at": row.get("created_at"),
        **metrics,
        "sets": sets,
    }


def _validate_references(
    client: Client,
    user_id: str,
    template_id: UUID | None,
    sets: list[WorkoutSetCreate],
) -> None:
    if template_id is not None:
        template_lookup = (
            client.table("workout_templates")
            .select("id")
            .eq("id", str(template_id))
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        if not (getattr(template_lookup, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Referenced workout template is invalid or inaccessible.",
            )

    unique_exercise_ids = sorted({str(item.exercise_id) for item in sets})
    exercise_lookup = (
        client.table("exercises")
        .select("id")
        .in_("id", unique_exercise_ids)
        .execute()
    )
    found_ids = {
        str(row["id"])
        for row in (getattr(exercise_lookup, "data", None) or [])
    }
    missing = [eid for eid in unique_exercise_ids if eid not in found_ids]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more exercise IDs are invalid or inaccessible.",
        )


def _fetch_session_detail(
    client: Client,
    user_id: str,
    session_id: str,
) -> dict[str, Any] | None:
    response = (
        client.table("workout_sessions")
        .select(SESSION_DETAIL_SELECT)
        .eq("id", session_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    rows = getattr(response, "data", None) or []
    return _serialize_session_detail(rows[0]) if rows else None


@router.get("")
def list_workouts(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("workout_sessions")
            .select(SESSION_LIST_SELECT)
            .eq("user_id", current_user.id)
            .order("workout_date", desc=True)
            .order("created_at", desc=True)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to list workout sessions from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch workout sessions from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    return [_serialize_session_summary(row) for row in rows]


@router.get("/{session_id}")
def get_workout(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    session_id_str = str(session_id)

    try:
        detail = _fetch_session_detail(client, current_user.id, session_id_str)
    except Exception:
        logger.exception(
            "Failed to fetch workout session_id=%s for user_id=%s",
            session_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch workout session from Supabase.",
        ) from None

    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout session not found.",
        )

    return detail


@router.post("", status_code=status.HTTP_201_CREATED)
def create_workout(
    payload: WorkoutSessionCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    workout_date = (payload.workout_date or date.today()).isoformat()
    created_session_id: str | None = None

    try:
        _validate_references(
            client,
            current_user.id,
            payload.template_id,
            payload.sets,
        )

        session_response = (
            client.table("workout_sessions")
            .insert(
                {
                    "user_id": current_user.id,
                    "template_id": str(payload.template_id)
                    if payload.template_id
                    else None,
                    "title": payload.title,
                    "workout_date": workout_date,
                    "notes": payload.notes,
                }
            )
            .execute()
        )
        session_rows = getattr(session_response, "data", None) or []
        if not session_rows:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Workout session was created but no record was returned.",
            )

        created_session_id = str(session_rows[0]["id"])

        set_rows = [
            {
                "user_id": current_user.id,
                "session_id": created_session_id,
                "exercise_id": str(item.exercise_id),
                "set_number": item.set_number,
                "weight_kg": item.weight_kg,
                "reps": item.reps,
                "rir": item.rir,
                "notes": item.notes,
            }
            for item in payload.sets
        ]

        try:
            client.table("workout_sets").insert(set_rows).execute()
        except Exception:
            logger.exception(
                "Failed to insert workout sets for session_id=%s user_id=%s; rolling back session",
                created_session_id,
                current_user.id,
            )
            try:
                (
                    client.table("workout_sessions")
                    .delete()
                    .eq("id", created_session_id)
                    .eq("user_id", current_user.id)
                    .execute()
                )
            except Exception:
                logger.exception(
                    "Failed to roll back empty workout session_id=%s for user_id=%s",
                    created_session_id,
                    current_user.id,
                )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to save workout sets. Session creation was rolled back.",
            ) from None

        detail = _fetch_session_detail(
            client, current_user.id, created_session_id
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to create workout session in Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create workout session in Supabase.",
        ) from None

    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to load created workout session.",
        )

    return detail


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    client = get_user_supabase_client(current_user.access_token)
    session_id_str = str(session_id)

    try:
        existing = (
            client.table("workout_sessions")
            .select("id")
            .eq("id", session_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout session not found.",
            )

        (
            client.table("workout_sessions")
            .delete()
            .eq("id", session_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to delete workout session_id=%s for user_id=%s",
            session_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete workout session from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)
