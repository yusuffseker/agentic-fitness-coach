import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from postgrest.exceptions import APIError

from app.core.auth import (
    AuthenticatedUser,
    get_current_user,
    get_user_supabase_client,
)
from app.schemas.workout import ExerciseCreate

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/exercises", tags=["exercises"])


def _serialize_exercise(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row.get("user_id"),
        "name": row["name"],
        "muscle_group": row["muscle_group"],
        "equipment": row.get("equipment"),
        "created_at": row.get("created_at"),
        "is_custom": row.get("user_id") is not None,
    }


def _is_foreign_key_violation(exc: Exception) -> bool:
    if isinstance(exc, APIError) and getattr(exc, "code", None) == "23503":
        return True
    message = str(exc).lower()
    return "23503" in message or "foreign key" in message


@router.get("")
def list_exercises(
    muscle_group: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        query = client.table("exercises").select(
            "id, user_id, name, muscle_group, equipment, created_at"
        )

        if muscle_group and muscle_group.strip():
            query = query.eq("muscle_group", muscle_group.strip().lower())

        if search and search.strip():
            query = query.ilike("name", f"%{search.strip()}%")

        response = query.order("name").execute()
    except Exception:
        logger.exception(
            "Failed to list exercises from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch exercises from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    return [_serialize_exercise(row) for row in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_exercise(
    payload: ExerciseCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)

    insert_data = {
        "user_id": current_user.id,
        "name": payload.name,
        "muscle_group": payload.muscle_group,
        "equipment": payload.equipment,
    }

    try:
        response = client.table("exercises").insert(insert_data).execute()
    except Exception:
        logger.exception(
            "Failed to create exercise in Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create exercise in Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Exercise was created but no record was returned.",
        )

    return _serialize_exercise(rows[0])


@router.delete("/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exercise(
    exercise_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    client = get_user_supabase_client(current_user.access_token)
    exercise_id_str = str(exercise_id)

    try:
        lookup = (
            client.table("exercises")
            .select("id, user_id")
            .eq("id", exercise_id_str)
            .limit(1)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to look up exercise_id=%s for user_id=%s",
            exercise_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to verify exercise in Supabase.",
        ) from None

    rows = getattr(lookup, "data", None) or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exercise not found.",
        )

    owner_id = rows[0].get("user_id")
    if owner_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Global system exercises cannot be deleted.",
        )

    if str(owner_id) != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own custom exercises.",
        )

    try:
        (
            client.table("exercises")
            .delete()
            .eq("id", exercise_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except Exception as exc:
        if _is_foreign_key_violation(exc):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This exercise is used in past workout sets and cannot be deleted.",
            ) from None

        logger.exception(
            "Failed to delete exercise_id=%s for user_id=%s",
            exercise_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete exercise from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)
