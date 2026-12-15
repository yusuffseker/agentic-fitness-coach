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
from app.schemas.workout import (
    TemplateCreate,
    TemplateExerciseInput,
    TemplateUpdate,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/templates", tags=["templates"])

TEMPLATE_SELECT = (
    "id, user_id, name, notes, created_at, "
    "template_exercises("
    "id, template_id, exercise_id, order_index, target_sets, target_reps, "
    "exercises(id, user_id, name, muscle_group, equipment)"
    ")"
)


def _serialize_template(row: dict[str, Any]) -> dict[str, Any]:
    raw_items = row.get("template_exercises") or []
    sorted_items = sorted(
        raw_items,
        key=lambda item: (item.get("order_index", 0), str(item.get("id", ""))),
    )

    exercises: list[dict[str, Any]] = []
    for item in sorted_items:
        exercise = item.get("exercises") or {}
        exercises.append(
            {
                "id": item["id"],
                "exercise_id": item["exercise_id"],
                "order_index": item["order_index"],
                "target_sets": item.get("target_sets"),
                "target_reps": item.get("target_reps"),
                "name": exercise.get("name"),
                "muscle_group": exercise.get("muscle_group"),
                "equipment": exercise.get("equipment"),
                "is_custom": exercise.get("user_id") is not None
                if exercise
                else False,
            }
        )

    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "name": row["name"],
        "notes": row.get("notes"),
        "created_at": row.get("created_at"),
        "exercises": exercises,
    }


def _validate_exercise_ids(
    client: Client,
    items: list[TemplateExerciseInput],
) -> None:
    if not items:
        return

    unique_ids = sorted({str(item.exercise_id) for item in items})
    response = (
        client.table("exercises")
        .select("id")
        .in_("id", unique_ids)
        .execute()
    )
    found_ids = {str(row["id"]) for row in (getattr(response, "data", None) or [])}
    missing = [eid for eid in unique_ids if eid not in found_ids]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more exercise IDs are invalid or inaccessible.",
        )


def _build_template_exercise_rows(
    user_id: str,
    template_id: str,
    items: list[TemplateExerciseInput],
) -> list[dict[str, Any]]:
    sorted_items = sorted(items, key=lambda item: item.order_index)
    return [
        {
            "user_id": user_id,
            "template_id": template_id,
            "exercise_id": str(item.exercise_id),
            "order_index": idx,
            "target_sets": item.target_sets,
            "target_reps": item.target_reps,
        }
        for idx, item in enumerate(sorted_items)
    ]


def _fetch_template(
    client: Client,
    user_id: str,
    template_id: str,
) -> dict[str, Any] | None:
    response = (
        client.table("workout_templates")
        .select(TEMPLATE_SELECT)
        .eq("id", template_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    rows = getattr(response, "data", None) or []
    return _serialize_template(rows[0]) if rows else None


@router.get("")
def list_templates(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("workout_templates")
            .select(TEMPLATE_SELECT)
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to list workout templates from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch workout templates from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    return [_serialize_template(row) for row in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_template(
    payload: TemplateCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        _validate_exercise_ids(client, payload.exercises)

        template_response = (
            client.table("workout_templates")
            .insert(
                {
                    "user_id": current_user.id,
                    "name": payload.name,
                    "notes": payload.notes,
                }
            )
            .execute()
        )
        template_rows = getattr(template_response, "data", None) or []
        if not template_rows:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Template was created but no record was returned.",
            )

        template_id = str(template_rows[0]["id"])

        if payload.exercises:
            exercise_rows = _build_template_exercise_rows(
                current_user.id,
                template_id,
                payload.exercises,
            )
            client.table("template_exercises").insert(exercise_rows).execute()

        created = _fetch_template(client, current_user.id, template_id)
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to create workout template in Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create workout template in Supabase.",
        ) from None

    if created is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to load created workout template.",
        )

    return created


@router.put("/{template_id}")
def update_template(
    template_id: UUID,
    payload: TemplateUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    template_id_str = str(template_id)

    try:
        existing = (
            client.table("workout_templates")
            .select("id")
            .eq("id", template_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout template not found.",
            )

        _validate_exercise_ids(client, payload.exercises)

        (
            client.table("workout_templates")
            .update({"name": payload.name, "notes": payload.notes})
            .eq("id", template_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )

        (
            client.table("template_exercises")
            .delete()
            .eq("template_id", template_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )

        if payload.exercises:
            exercise_rows = _build_template_exercise_rows(
                current_user.id,
                template_id_str,
                payload.exercises,
            )
            client.table("template_exercises").insert(exercise_rows).execute()

        updated = _fetch_template(client, current_user.id, template_id_str)
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to update workout template_id=%s for user_id=%s",
            template_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to update workout template in Supabase.",
        ) from None

    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout template not found.",
        )

    return updated


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_template(
    template_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    client = get_user_supabase_client(current_user.access_token)
    template_id_str = str(template_id)

    try:
        existing = (
            client.table("workout_templates")
            .select("id")
            .eq("id", template_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout template not found.",
            )

        (
            client.table("workout_templates")
            .delete()
            .eq("id", template_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to delete workout template_id=%s for user_id=%s",
            template_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete workout template from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)
