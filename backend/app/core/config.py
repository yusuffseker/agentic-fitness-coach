import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(ENV_PATH)

DEFAULT_GEMINI_MODEL = "gemini-3.8-flash"


@dataclass(frozen=True)
class Settings:
    allowed_origins: list[str]
    supabase_url: str
    supabase_anon_key: str
    gemini_api_key: str
    gemini_model: str


def parse_allowed_origins(raw_origins: str) -> list[str]:
    return [
        cleaned
        for origin in raw_origins.split(",")
        if (cleaned := origin.strip().rstrip("/"))
    ]


def load_settings() -> Settings:
    raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
    allowed_origins = parse_allowed_origins(raw_origins)

    gemini_model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip()

    return Settings(
        allowed_origins=allowed_origins,
        supabase_url=os.getenv("SUPABASE_URL", "").strip(),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", "").strip(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=gemini_model or DEFAULT_GEMINI_MODEL,
    )


settings = load_settings()
