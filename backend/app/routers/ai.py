import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.agents.llm import LLMError
from app.agents.logger_agent import parse_food_text
from app.core.auth import AuthenticatedUser, get_current_user
from app.schemas.ai import FoodParseRequest, FoodParseResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai", tags=["ai"])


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
