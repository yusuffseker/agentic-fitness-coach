from dataclasses import dataclass
from typing import Any, Literal

from pydantic import BaseModel
from supabase import Client

from app.agents.coach_agent import run_coach_agent
from app.agents.llm import generate_structured_output
from app.agents.logger_agent import parse_food_text
from app.schemas.ai import ChatIntent, FoodParseResponse, MealType

ORCHESTRATOR_SYSTEM_INSTRUCTION = """You are an intent router for a Turkish fitness and nutrition coach app.
Classify the user's latest message into one of two intents:

1. "log_food":
   - Use ONLY when the user is reporting food or drinks they consumed and wants to log/record them (or explicitly states what they ate/drank to add to their diary, e.g., "Öğlen 1 tabak tavuklu pilav ve 1 ayran içtim, kaydet", "Sabah 3 yumurta yedim ekle", "Ara öğün 1 muz ve 20g badem yedim").
   - Optionally set `default_meal_type` if clearly implied ("breakfast", "lunch", "dinner", "snack"), otherwise null.

2. "coach":
   - Use for ALL questions, analysis requests, coaching advice, nutrition/macro checks, workout reviews, training plans, or conversational messages (e.g., "Bugünkü kalori ve protein durumum nasıl?", "Son antrenmanımı analiz et", "Akşam ne yemeliyim?", "Yarın bacak çalışacağım önerin ne?").
   - If the user asks a question about their intake rather than reporting new food to log, always choose "coach".
"""


class IntentClassification(BaseModel):
    intent: Literal["log_food", "coach"]
    default_meal_type: MealType | None = None


@dataclass(frozen=True)
class OrchestratorResult:
    intent: ChatIntent
    assistant_message: str
    tools_used: list[str]
    parsed_food: FoodParseResponse | None = None


def classify_user_intent(user_message: str) -> IntentClassification:
    return generate_structured_output(
        system_instruction=ORCHESTRATOR_SYSTEM_INSTRUCTION,
        user_prompt=f"User message: {user_message}",
        response_schema=IntentClassification,
        temperature=0.0,
    )


def _format_food_confirmation_message(parsed: FoodParseResponse) -> str:
    if not parsed.items:
        return (
            parsed.note
            or "Mesajında kaydedilecek net bir yiyecek veya içecek algılayamadım. Miktar belirterek tekrar yazabilir misin?"
        )

    total_calories = sum(item.calories for item in parsed.items)
    total_protein = round(sum(item.protein_g for item in parsed.items), 1)
    names = ", ".join(item.food_name for item in parsed.items)

    summary = (
        f"Şunları algıladım: {names} (toplam ~{total_calories} kcal, {total_protein}g protein). "
        "Aşağıdaki onay kartından kontrol edip düzenleyerek günlüğüne kaydedebilirsin."
    )
    if parsed.note:
        return f"{summary}\n\nNot: {parsed.note}"
    return summary


def run_orchestrator(
    *,
    user_message: str,
    history: list[dict[str, Any]],
    supabase_client: Client,
    user_id: str,
) -> OrchestratorResult:
    """Route user messages between the Human-in-the-Loop Food Logger and the Coach Agent."""
    classification = classify_user_intent(user_message)

    if classification.intent == "log_food":
        parsed_food = parse_food_text(
            text=user_message,
            default_meal_type=classification.default_meal_type,
        )
        return OrchestratorResult(
            intent="log_food",
            assistant_message=_format_food_confirmation_message(parsed_food),
            tools_used=[],
            parsed_food=parsed_food,
        )

    coach_result = run_coach_agent(
        user_message=user_message,
        history=history,
        supabase_client=supabase_client,
        user_id=user_id,
    )
    return OrchestratorResult(
        intent="coach",
        assistant_message=coach_result.assistant_message,
        tools_used=coach_result.tools_used,
        parsed_food=None,
    )
