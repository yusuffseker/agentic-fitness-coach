import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import (
    AuthenticatedUser,
    get_current_user,
    get_user_supabase_client,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["profile"])


@router.get("/me")
def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("profiles")
            .select("*")
            .eq("id", current_user.id)
            .limit(1)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to fetch user profile from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch user profile from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    profile = rows[0] if rows else None

    return {
        "user_id": current_user.id,
        "email": current_user.email,
        "profile": profile,
    }
