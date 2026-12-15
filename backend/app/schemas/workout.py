from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

MuscleGroup = Literal["chest", "back", "shoulders", "legs", "arms", "core"]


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


class ExerciseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    muscle_group: MuscleGroup
    equipment: str | None = Field(default=None, max_length=60)

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: Any) -> Any:
        return _clean_required_text(value)

    @field_validator("muscle_group", mode="before")
    @classmethod
    def clean_muscle_group(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("equipment", mode="before")
    @classmethod
    def clean_equipment(cls, value: Any) -> Any:
        return _clean_optional_text(value)


class TemplateExerciseInput(BaseModel):
    exercise_id: UUID
    order_index: int = Field(ge=0)
    target_sets: int | None = Field(default=None, ge=1, le=50)
    target_reps: str | None = Field(default=None, max_length=40)

    @field_validator("target_reps", mode="before")
    @classmethod
    def clean_target_reps(cls, value: Any) -> Any:
        return _clean_optional_text(value)


class TemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)
    exercises: list[TemplateExerciseInput] = Field(default_factory=list)

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: Any) -> Any:
        return _clean_required_text(value)

    @field_validator("notes", mode="before")
    @classmethod
    def clean_notes(cls, value: Any) -> Any:
        return _clean_optional_text(value)


class TemplateUpdate(TemplateCreate):
    pass
