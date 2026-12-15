from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

GoalType = Literal["fat_loss", "muscle_gain", "recomposition", "maintenance"]


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)
    height_cm: float | None = Field(default=None, ge=100, le=250)
    weight_kg: float | None = Field(default=None, ge=30, le=300)
    goal: GoalType | None = None
    daily_calorie_target: int | None = Field(default=None, ge=800, le=6000)
    daily_protein_target: int | None = Field(default=None, ge=30, le=400)

    @field_validator("display_name", mode="before")
    @classmethod
    def clean_display_name(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned if cleaned else None
        return value

    @field_validator("goal", mode="before")
    @classmethod
    def clean_goal(cls, value: Any) -> Any:
        if isinstance(value, str) and not value.strip():
            return None
        return value
