from dataclasses import dataclass

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client, ClientOptions, create_client

from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: str | None
    access_token: str


def _require_supabase_config() -> tuple[str, str]:
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase environment variables are not configured on the server.",
        )
    return settings.supabase_url, settings.supabase_anon_key


def _create_supabase_client() -> Client:
    supabase_url, supabase_anon_key = _require_supabase_config()
    options = ClientOptions(
        auto_refresh_token=False,
        persist_session=False,
    )
    return create_client(supabase_url, supabase_anon_key, options=options)


def get_user_supabase_client(token: str) -> Client:
    """Create a fresh per-request Supabase client scoped to the user's JWT for RLS."""
    client = _create_supabase_client()
    client.postgrest.auth(token)
    return client


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Validate the Bearer JWT with Supabase Auth and return the authenticated user."""
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()
    client = _create_supabase_client()

    try:
        user_response = client.auth.get_user(token)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    user = getattr(user_response, "user", None)
    if user is None or not getattr(user, "id", None):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return AuthenticatedUser(
        id=str(user.id),
        email=getattr(user, "email", None),
        access_token=token,
    )
