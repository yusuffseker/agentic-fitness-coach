import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.agents.llm import LLMError
from app.agents.logger_agent import parse_food_text
from app.agents.memory_summarizer import generate_weekly_athlete_memory
from app.agents.orchestrator import run_orchestrator
from app.core.auth import (
    AuthenticatedUser,
    get_current_user,
    get_user_supabase_client,
)
from app.schemas.ai import (
    AthleteMemoryResponse,
    ChatMessageResponse,
    ChatRequest,
    ChatSendResponse,
    FoodParseRequest,
    FoodParseResponse,
    MemoryListResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai", tags=["ai"])

CHAT_HISTORY_LIMIT = 50
CHAT_CONTEXT_LIMIT = 10


def _serialize_chat_message(row: dict[str, Any]) -> ChatMessageResponse:
    return ChatMessageResponse(
        id=str(row["id"]),
        role=row["role"],
        content=row["content"],
        created_at=row.get("created_at"),
    )


def _serialize_athlete_memory(row: dict[str, Any]) -> AthleteMemoryResponse:
    return AthleteMemoryResponse(
        id=str(row["id"]),
        summary_markdown=row["summary_markdown"],
        period_start=str(row["period_start"])
        if row.get("period_start") is not None
        else None,
        period_end=str(row["period_end"])
        if row.get("period_end") is not None
        else None,
        is_active=bool(row.get("is_active", False)),
        created_at=row.get("created_at"),
    )


@router.post("/parse-food", response_model=FoodParseResponse)
def parse_food(
    payload: FoodParseRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> FoodParseResponse:
    """Parse natural-language food text via Gemini without writing to the database."""
    try:
        return parse_food_text(
            text=payload.text,
            default_meal_type=payload.default_meal_type,
        )
    except LLMError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from None
    except Exception:
        logger.exception(
            "Unexpected failure in POST /api/ai/parse-food for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to analyze food description with AI.",
        ) from None


@router.get("/chat/history", response_model=list[ChatMessageResponse])
def get_chat_history(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[ChatMessageResponse]:
    """Return the user's latest 50 chat messages ordered oldest to newest."""
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("chat_messages")
            .select("id, role, content, created_at")
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .limit(CHAT_HISTORY_LIMIT)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to fetch chat history from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch chat history from Supabase.",
        ) from None

    rows = list(reversed(getattr(response, "data", None) or []))
    return [_serialize_chat_message(row) for row in rows]


@router.post("/chat", response_model=ChatSendResponse)
def send_chat_message(
    payload: ChatRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatSendResponse:
    """Save user message, run Orchestrator (Coach or Food Logger), save assistant reply."""
    client = get_user_supabase_client(current_user.access_token)

    try:
        history_response = (
            client.table("chat_messages")
            .select("role, content, created_at")
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .limit(CHAT_CONTEXT_LIMIT)
            .execute()
        )
        recent_history = list(
            reversed(getattr(history_response, "data", None) or [])
        )

        user_insert = (
            client.table("chat_messages")
            .insert(
                {
                    "user_id": current_user.id,
                    "role": "user",
                    "content": payload.message,
                }
            )
            .execute()
        )
        user_rows = getattr(user_insert, "data", None) or []
        if not user_rows:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to persist user chat message.",
            )
        saved_user_message = _serialize_chat_message(user_rows[0])
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to prepare/save user chat message for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to save chat message to Supabase.",
        ) from None

    try:
        result = run_orchestrator(
            user_message=payload.message,
            history=recent_history,
            supabase_client=client,
            user_id=current_user.id,
        )
    except LLMError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from None
    except Exception:
        logger.exception(
            "Unexpected orchestrator failure in POST /api/ai/chat for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate AI coach response.",
        ) from None

    try:
        assistant_insert = (
            client.table("chat_messages")
            .insert(
                {
                    "user_id": current_user.id,
                    "role": "assistant",
                    "content": result.assistant_message,
                }
            )
            .execute()
        )
        assistant_rows = getattr(assistant_insert, "data", None) or []
        if not assistant_rows:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to persist assistant chat message.",
            )
        saved_assistant_message = _serialize_chat_message(assistant_rows[0])
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to save assistant chat message for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to save assistant reply to Supabase.",
        ) from None

    return ChatSendResponse(
        intent=result.intent,
        user_message=saved_user_message,
        assistant_message=saved_assistant_message,
        tools_used=result.tools_used,
        parsed_food=result.parsed_food,
    )


@router.delete("/chat/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_history(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    """Delete all chat messages belonging to the authenticated user."""
    client = get_user_supabase_client(current_user.access_token)

    try:
        (
            client.table("chat_messages")
            .delete()
            .eq("user_id", current_user.id)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to clear chat history for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to clear chat history from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/memories", response_model=MemoryListResponse)
def list_athlete_memories(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> MemoryListResponse:
    """List the authenticated user's weekly athlete memories newest first."""
    client = get_user_supabase_client(current_user.access_token)

    try:
        response = (
            client.table("athlete_memories")
            .select(
                "id, summary_markdown, period_start, period_end, is_active, created_at"
            )
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .execute()
        )
    except Exception:
        logger.exception(
            "Failed to fetch athlete memories from Supabase for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch athlete memories from Supabase.",
        ) from None

    rows = getattr(response, "data", None) or []
    items = [_serialize_athlete_memory(row) for row in rows]
    active_memory = next((item for item in items if item.is_active), None)

    return MemoryListResponse(items=items, active_memory=active_memory)


@router.post(
    "/memories/generate",
    status_code=status.HTTP_201_CREATED,
    response_model=AthleteMemoryResponse,
)
def generate_athlete_memory(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AthleteMemoryResponse:
    """Generate and persist a new active 7-day Markdown athlete memory summary."""
    client = get_user_supabase_client(current_user.access_token)

    try:
        created_row = generate_weekly_athlete_memory(
            supabase_client=client,
            user_id=current_user.id,
        )
    except LLMError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from None
    except Exception:
        logger.exception(
            "Failed to generate weekly athlete memory for user_id=%s",
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate weekly athlete memory.",
        ) from None

    return _serialize_athlete_memory(created_row)


@router.delete("/memories/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_athlete_memory(
    memory_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    """Delete one of the authenticated user's athlete memory summaries."""
    client = get_user_supabase_client(current_user.access_token)
    memory_id_str = str(memory_id)

    try:
        existing = (
            client.table("athlete_memories")
            .select("id")
            .eq("id", memory_id_str)
            .eq("user_id", current_user.id)
            .limit(1)
            .execute()
        )
        if not (getattr(existing, "data", None) or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Athlete memory not found.",
            )

        (
            client.table("athlete_memories")
            .delete()
            .eq("id", memory_id_str)
            .eq("user_id", current_user.id)
            .execute()
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "Failed to delete athlete memory_id=%s for user_id=%s",
            memory_id_str,
            current_user.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete athlete memory from Supabase.",
        ) from None

    return Response(status_code=status.HTTP_204_NO_CONTENT)
