from datetime import date
import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.auth import (
    AuthenticatedUser,
    get_current_user,
    get_user_supabase_client,
)
from app.schemas.nutrition import (
    FavoriteFoodCreate,
    FavoriteQuickLogCreate,
    FoodLogCreate,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/nutrition", tags=["nutrition"])


def _serialize_food_log(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "log_date": row["log_date"],
        "meal_type": row.get("meal_type"),
        "food_name": row["food_name"],
        "calories": int(row.get("calories") or 0),
        "protein_g": round(float(row.get("protein_g") or 0), 1),
        "carbs_g": round(float(row.get("carbs_g") or 0), 1),
        "fat_g": round(float(row.get("fat_g") or 0), 1),
        "source": row.get("source") or "manual",
        "created_at": row.get("created_at"),
    }


def _serialize_favorite_food(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "name": row["name"],
        "serving_desc": row.get("serving_desc"),
        "calories": int(row.get("calories") or 0),
        "protein_g": round(float(row.get("protein_g") or 0), 1),
        "carbs_g": round(float(row.get("carbs_g") or 0), 1),
        "fat_g": round(float(row.get("fat_g") or 0), 1),
        "created_at": row.get("created_at"),
    }


def _compute_daily_totals(logs: list[dict[str, Any]]) -> dict[str, Any]:
    calories = sum(item["calories"] for item in logs)
    protein_g = round(sum(item["protein_g"] for item in logs), 1)
    carbs_g = round(sum(item["carbs_g"] for item in logs), 1)
    fat_g = round(sum(item["fat_g"] for item in logs), 1)
    return {
        "calories": calories,
        "protein_g": protein_g,
        "carbs_g": carbs_g,
        "fat_g": fat_g,
    }


def _format_servings_suffix(servings: float) -> str:
    if abs(servings - 1.0) < 1e-9:
        return ""
    formatted = f"{servings:.2f}".rstrip("0").rstrip(".")
    return f" ({formatted}x)"


@router.get("/logs")
def list_food_logs(
    log_date: date | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    target_date = (log_date or date.today()).isoformat()

    try:
        response = (
            client.table("food_logs")
            .select(
                "id, user_id, log_date, meal_type, food_name, calories, "
                "protein_g, carbs_g, fat_g, source, created_at"
            )
            .eq("user_id", current_user.id)
            .eq("log_date", target_date)
            .order("created_at")
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to fetch food logs for user_id=%s log_date=%s",
            current_user.id,
            target_date,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch food logs from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    logs = [_serialize_food_log(row) for row in rows]

    return {
        "log_date": target_date,
        "logs": logs,
        "totals": _compute_daily_totals(logs),
    }


@router.post("/logs", status_code=status.HTTP_201_CREATED)
def create_food_log(
    payload: FoodLogCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    target_date = (payload.log_date or date.today()).isoformat()

    insert_data = {
        "user_id": current_user.id,
        "log_date": target_date,
        "meal_type": payload.meal_type,
        "food_name": payload.food_name,
        "calories": payload.calories,
        "protein_g": round(payload.protein_g, 1),
        "carbs_g": round(payload.carbs_g, 1),
        "fat_g": round(payload.fat_g, 1),
        "source": payload.source,
    }

    try:
        response = client.table("food_logs").insert(insert_data).execute()
    except Exception:
        logger.exception(
            "Failed to create food log in Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create food log in Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Food log was created but no record was returned.",
        )

    return _serialize_food_log(rows[0])


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_food_log(
    log_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    client = get_user_supabase_client(current_user.access_token)
    log_id_str = str(log_id)

    try:
        existing = (
            client.table("food_logs")
            .select("id")
            .eq("id", log_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food log not found.",
            )

        (
            client.table("food_logs")
            .delete()
            .eq("id", log_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to delete food log_id=%s for user_id=%s",
            log_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete food log from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/favorites")
def list_favorite_foods(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("favorite_foods")
            .select(
                "id, user_id, name, serving_desc, calories, "
                "protein_g, carbs_g, fat_g, created_at"
            )
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to list favorite foods from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch favorite foods from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    return [_serialize_favorite_food(row) for row in rows]


@router.post("/favorites", status_code=status.HTTP_201_CREATED)
def create_favorite_food(
    payload: FavoriteFoodCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)

    insert_data = {
        "user_id": current_user.id,
        "name": payload.name,
        "serving_desc": payload.serving_desc,
        "calories": payload.calories,
        "protein_g": round(payload.protein_g, 1),
        "carbs_g": round(payload.carbs_g, 1),
        "fat_g": round(payload.fat_g, 1),
    }

    try:
        response = client.table("favorite_foods").insert(insert_data).execute()
    except Exception:
        logger.exception(
            "Failed to create favorite food in Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create favorite food in Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Favorite food was created but no record was returned.",
        )

    return _serialize_favorite_food(rows[0])


@router.delete("/favorites/{favorite_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_favorite_food(
    favorite_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    client = get_user_supabase_client(current_user.access_token)
    favorite_id_str = str(favorite_id)

    try:
        existing = (
            client.table("favorite_foods")
            .select("id")
            .eq("id", favorite_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Favorite food not found.",
            )

        (
            client.table("favorite_foods")
            .delete()
            .eq("id", favorite_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to delete favorite_id=%s for user_id=%s",
            favorite_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete favorite food from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/favorites/{favorite_id}/log", status_code=status.HTTP_201_CREATED)
def log_favorite_food(
    favorite_id: UUID,
    payload: FavoriteQuickLogCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)
    favorite_id_str = str(favorite_id)
    target_date = (payload.log_date or date.today()).isoformat()

    try:
        lookup = (
            client.table("favorite_foods")
            .select("id, name, serving_desc, calories, protein_g, carbs_g, fat_g")
            .eq("id", favorite_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        fav_rows = getattr(lookup, "data", None) or []
        if not fav_rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Favorite food not found.",
            )

        fav = fav_rows[0]
        servings = float(payload.servings)
        scaled_name = f"{fav['name']}{_format_servings_suffix(servings)}"

        insert_data = {
            "user_id": current_user.id,
            "log_date": target_date,
            "meal_type": payload.meal_type,
            "food_name": scaled_name[:160],
            "calories": int(round(int(fav.get("calories") or 0) * servings)),
            "protein_g": round(float(fav.get("protein_g") or 0) * servings, 1),
            "carbs_g": round(float(fav.get("carbs_g") or 0) * servings, 1),
            "fat_g": round(float(fav.get("fat_g") or 0) * servings, 1),
            "source": "favorite",
        }

        response = client.table("food_logs").insert(insert_data).execute()
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to log favorite_id=%s for user_id=%s",
            favorite_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to log favorite food in Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Favorite food log was created but no record was returned.",
        )

    return _serialize_food_log(rows[0])
