import logging
from typing import TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel

from app.core.config import settings

logger = logging.getLogger(__name__)

SchemaT = TypeVar("SchemaT", bound=BaseModel)


class LLMError(Exception):
    """Base exception for Gemini API failures mapped to HTTP responses."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class LLMConfigurationError(LLMError):
    def __init__(self, detail: str = "GEMINI_API_KEY is not configured on the server.") -> None:
        super().__init__(status_code=503, detail=detail)


class LLMRateLimitError(LLMError):
    def __init__(self, detail: str = "AI service rate limit exceeded. Please retry shortly.") -> None:
        super().__init__(status_code=429, detail=detail)


class LLMUnavailableError(LLMError):
    def __init__(self, detail: str = "AI service is temporarily overloaded. Please retry shortly.") -> None:
        super().__init__(status_code=503, detail=detail)


class LLMUpstreamError(LLMError):
    def __init__(self, detail: str = "AI service returned an unexpected error.") -> None:
        super().__init__(status_code=502, detail=detail)


def get_gemini_client() -> genai.Client:
    """Create a Gemini API client using the configured API key."""
    if not settings.gemini_api_key:
        raise LLMConfigurationError()
    return genai.Client(api_key=settings.gemini_api_key)


def get_gemini_model_name() -> str:
    return settings.gemini_model


def _extract_status_code(exc: Exception) -> int | None:
    code = getattr(exc, "code", None)
    if isinstance(code, int):
        return code
    status_code = getattr(exc, "status_code", None)
    if isinstance(status_code, int):
        return status_code
    message = str(exc)
    if "429" in message or "RESOURCE_EXHAUSTED" in message:
        return 429
    if "503" in message or "UNAVAILABLE" in message or "overloaded" in message.lower():
        return 503
    return None


def generate_structured_output(
    *,
    system_instruction: str,
    user_prompt: str,
    response_schema: type[SchemaT],
    temperature: float = 0.2,
    model: str | None = None,
) -> SchemaT:
    """Call Gemini with structured JSON output validated against a Pydantic schema."""
    client = get_gemini_client()
    model_name = model or get_gemini_model_name()

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=response_schema,
        temperature=temperature,
    )

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=config,
        )
    except genai_errors.APIError as exc:
        status_code = _extract_status_code(exc)
        logger.exception(
            "Gemini API error (model=%s, status_code=%s)",
            model_name,
            status_code,
        )
        if status_code == 429:
            raise LLMRateLimitError() from exc
        if status_code == 503:
            raise LLMUnavailableError() from exc
        raise LLMUpstreamError() from exc
    except Exception as exc:
        status_code = _extract_status_code(exc)
        logger.exception("Unexpected error calling Gemini API (model=%s)", model_name)
        if status_code == 429:
            raise LLMRateLimitError() from exc
        if status_code == 503:
            raise LLMUnavailableError() from exc
        raise LLMUpstreamError() from exc

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, response_schema):
        return parsed
    if parsed is not None:
        return response_schema.model_validate(parsed)

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        logger.error("Gemini returned an empty response body (model=%s)", model_name)
        raise LLMUpstreamError("AI service returned an empty response.")

    try:
        return response_schema.model_validate_json(raw_text)
    except Exception as exc:
        logger.exception("Failed to parse Gemini structured JSON output")
        raise LLMUpstreamError("AI response could not be parsed.") from exc
