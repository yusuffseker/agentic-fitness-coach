from datetime import date
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

MealType = Literal["breakfast", "lunch", "dinner", "snack"]
FoodLogSource = Literal["manual", "favorite", "ai"]


def _clean_required_text(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip()
    return value


def _clean_optional_text(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned if cleaned else None
    return value


def _clean_lower_text(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _clean_empty_date(value: Any) -> Any:
    if isinstance(value, str) and not value.strip():
        return None
    return value


class FoodLogCreate(BaseModel):
    log_date: date | None = None
    meal_type: MealType
    food_name: str = Field(min_length=1, max_length=160)
    calories: int = Field(ge=0, le=50000)
    protein_g: float = Field(default=0.0, ge=0, le=5000)
    carbs_g: float = Field(default=0.0, ge=0, le=5000)
    fat_g: float = Field(default=0.0, ge=0, le=5000)
    source: FoodLogSource = "manual"

    @field_validator("log_date", mode="before")
    @classmethod
    def clean_log_date(cls, value: Any) -> Any:
        return _clean_empty_date(value)

    @field_validator("meal_type", "source", mode="before")
    @classmethod
    def clean_enums(cls, value: Any) -> Any:
        return _clean_lower_text(value)

    @field_validator("food_name", mode="before")
    @classmethod
    def clean_food_name(cls, value: Any) -> Any:
        return _clean_required_text(value)


class FavoriteFoodCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    serving_desc: str | None = Field(default=None, max_length=120)
    calories: int = Field(ge=0, le=50000)
    protein_g: float = Field(default=0.0, ge=0, le=5000)
    carbs_g: float = Field(default=0.0, ge=0, le=5000)
    fat_g: float = Field(default=0.0, ge=0, le=5000)

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: Any) -> Any:
        return _clean_required_text(value)

    @field_validator("serving_desc", mode="before")
    @classmethod
    def clean_serving_desc(cls, value: Any) -> Any:
        return _clean_optional_text(value)


class FavoriteQuickLogCreate(BaseModel):
    log_date: date | None = None
    meal_type: MealType
    servings: float = Field(default=1.0, gt=0, le=20)

    @field_validator("log_date", mode="before")
    @classmethod
    def clean_log_date(cls, value: Any) -> Any:
        return _clean_empty_date(value)

    @field_validator("meal_type", mode="before")
    @classmethod
    def clean_meal_type(cls, value: Any) -> Any:
        return _clean_lower_text(value)
