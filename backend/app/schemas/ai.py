from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

MealType = Literal["breakfast", "lunch", "dinner", "snack"]
ChatIntent = Literal["log_food", "coach"]
ChatRole = Literal["user", "assistant"]


class FoodParseRequest(BaseModel):
    text: str = Field(min_length=2, max_length=500)
    default_meal_type: MealType | None = None

    @field_validator("text", mode="before")
    @classmethod
    def clean_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("default_meal_type", mode="before")
    @classmethod
    def clean_default_meal_type(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip().lower()
            return cleaned if cleaned else None
        return value


class ParsedFoodItem(BaseModel):
    food_name: str = Field(min_length=1, max_length=160)
    portion_desc: str = Field(min_length=1, max_length=120)
    meal_type: MealType
    calories: int = Field(ge=0)
    protein_g: float = Field(ge=0)
    carbs_g: float = Field(ge=0)
    fat_g: float = Field(ge=0)


class FoodParseResponse(BaseModel):
    items: list[ParsedFoodItem] = Field(default_factory=list)
    note: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)

    @field_validator("message", mode="before")
    @classmethod
    def clean_message(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value


class ChatMessageResponse(BaseModel):
    id: str
    role: ChatRole
    content: str
    created_at: str | None = None


class ChatSendResponse(BaseModel):
    intent: ChatIntent
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    tools_used: list[str] = Field(default_factory=list)
    parsed_food: FoodParseResponse | None = None


class AthleteMemoryResponse(BaseModel):
    id: str
    summary_markdown: str
    period_start: str | None = None
    period_end: str | None = None
    is_active: bool
    created_at: str | None = None


class MemoryListResponse(BaseModel):
    items: list[AthleteMemoryResponse] = Field(default_factory=list)
    active_memory: AthleteMemoryResponse | None = None
