from dataclasses import dataclass
from datetime import date
import logging
from typing import Any

from google.genai import types
from supabase import Client

from app.agents.llm import (
    get_gemini_client,
    get_gemini_model_name,
    raise_mapped_gemini_error,
)
from app.agents.tools import build_user_tools

logger = logging.getLogger(__name__)

MAX_TOOL_ROUNDS = 4
MAX_HISTORY_MESSAGES = 10


@dataclass(frozen=True)
class CoachAgentResult:
    assistant_message: str
    tools_used: list[str]


def _build_coach_system_instruction() -> str:
    return (
        "You are an evidence-based, direct, and grounded personal fitness and nutrition coach "
        "for the Agentic Fitness Coach application.\n"
        f"Today's date is {date.today().isoformat()}.\n\n"
        "Rules:\n"
        "1. Always respond in natural, clear, concise Turkish.\n"
        "2. Never fabricate or guess the user's profile metrics, calories, macros, or workout numbers. "
        "Before giving any numerical evaluation or personalized analysis, always call the relevant read-only tools first.\n"
        "3. If a tool shows missing data (for example, no profile targets set, no food logs today, or no workouts yet), "
        "state that honestly and give a practical next step.\n"
        "4. Keep advice actionable, balanced, and hype-free. Use short paragraphs or bullet points when helpful.\n"
        "5. Never provide medical diagnoses or replace a physician. For pain, injury, or medical conditions, "
        "advise consulting a qualified healthcare professional.\n"
        "6. If the user asks to log a meal during coaching, explain that they can describe the meal directly "
        "in chat or use the AI Quick Add card in the Nutrition tab to confirm and save it."
    )


def _extract_response_text(response: Any) -> str:
    text = getattr(response, "text", None)
    if isinstance(text, str) and text.strip():
        return text.strip()

    candidates = getattr(response, "candidates", None) or []
    parts_text: list[str] = []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        for part in getattr(content, "parts", None) or []:
            part_text = getattr(part, "text", None)
            if isinstance(part_text, str) and part_text.strip():
                parts_text.append(part_text.strip())
    return "\n".join(parts_text).strip()


def _build_conversation_contents(
    history: list[dict[str, Any]],
    user_message: str,
) -> list[types.Content]:
    contents: list[types.Content] = []
    trimmed_history = history[-MAX_HISTORY_MESSAGES:]

    for item in trimmed_history:
        role = item.get("role")
        text = str(item.get("content") or "").strip()
        if not text:
            continue
        gemini_role = "model" if role == "assistant" else "user"
        contents.append(
            types.Content(
                role=gemini_role,
                parts=[types.Part.from_text(text=text)],
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=user_message)],
        )
    )
    return contents


def run_coach_agent(
    *,
    user_message: str,
    history: list[dict[str, Any]],
    supabase_client: Client,
    user_id: str,
) -> CoachAgentResult:
    """Run the Gemini Coach Agent with per-request RLS tools and loop protection."""
    gemini_client = get_gemini_client()
    model_name = get_gemini_model_name()
    tool_bundle = build_user_tools(supabase_client, user_id)
    system_instruction = _build_coach_system_instruction()

    contents = _build_conversation_contents(history, user_message)
    tools_used: list[str] = []

    tool_config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        tools=[tool_bundle.gemini_tool],
        automatic_function_calling=types.AutomaticFunctionCallingConfig(
            disable=True
        ),
        temperature=0.4,
    )

    response: Any = None
    for _round in range(MAX_TOOL_ROUNDS):
        try:
            response = gemini_client.models.generate_content(
                model=model_name,
                contents=contents,
                config=tool_config,
            )
        except Exception as exc:
            raise_mapped_gemini_error(exc, model_name)

        function_calls = getattr(response, "function_calls", None) or []
        if not function_calls:
            final_text = _extract_response_text(response)
            return CoachAgentResult(
                assistant_message=final_text
                or "Şu an yanıt oluşturamadım. Lütfen sorunuzu biraz daha açık yazar mısınız?",
                tools_used=tools_used,
            )

        candidates = getattr(response, "candidates", None) or []
        if candidates and getattr(candidates[0], "content", None) is not None:
            contents.append(candidates[0].content)
        else:
            call_parts = [
                types.Part.from_function_call(
                    name=fc.name,
                    args=dict(fc.args or {}),
                )
                for fc in function_calls
            ]
            contents.append(types.Content(role="model", parts=call_parts))

        response_parts: list[types.Part] = []
        for fc in function_calls:
            tool_name = str(fc.name)
            tool_args = dict(fc.args or {})
            handler = tool_bundle.handlers.get(tool_name)

            if handler is None:
                tool_result: dict[str, Any] = {
                    "error": f"Unknown tool requested: {tool_name}"
                }
            else:
                if tool_name not in tools_used:
                    tools_used.append(tool_name)
                try:
                    tool_result = handler(tool_args)
                except Exception:
                    logger.exception(
                        "Coach tool '%s' failed for user_id=%s",
                        tool_name,
                        user_id,
                    )
                    tool_result = {
                        "error": f"Failed to fetch data from {tool_name}."
                    }

            response_parts.append(
                types.Part.from_function_response(
                    name=tool_name,
                    response=tool_result,
                )
            )

        contents.append(types.Content(role="user", parts=response_parts))

    # Max tool rounds reached: request one final synthesis turn without tools.
    final_config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=0.4,
    )
    try:
        final_response = gemini_client.models.generate_content(
            model=model_name,
            contents=contents,
            config=final_config,
        )
    except Exception as exc:
        raise_mapped_gemini_error(exc, model_name)

    final_text = _extract_response_text(final_response)
    return CoachAgentResult(
        assistant_message=final_text
        or "Verilerini inceledim ancak yanıtı tamamlayamadım. Lütfen tekrar dener misin?",
        tools_used=tools_used,
    )
