from app.agents.llm import generate_structured_output
from app.schemas.ai import FoodParseResponse, MealType, ParsedFoodItem

LOGGER_SYSTEM_INSTRUCTION = """You are a nutrition logging assistant specialized in Turkish cuisine and standard food portions.
Analyze the user's Turkish natural-language meal description and return structured JSON matching the provided schema.

Rules:
1. Estimate realistic calories (integer) and macros in grams (protein_g, carbs_g, fat_g, rounded to 1 decimal) based on Turkish cuisine and standard portions.
2. If the text mentions multiple foods or drinks, split each one into a separate item in `items`.
3. Write `food_name` and `portion_desc` in natural, concise Turkish (e.g., food_name="Haşlanmış Yumurta", portion_desc="3 adet orta boy").
4. Infer `meal_type` from context ("sabah"/"kahvaltı" -> "breakfast", "öğle" -> "lunch", "akşam" -> "dinner", "ara öğün"/"atıştırmalık" -> "snack"). If the meal type is not clear from the text, use the provided fallback meal type.
5. If the input contains no food/drink or is nonsensical, return an empty `items` list (`[]`) and explain briefly in Turkish inside `note`.
6. Keep `note` to at most one short, helpful Turkish sentence summarizing key portion assumptions (or explaining why no foods were found).
"""


def parse_food_text(
    text: str,
    default_meal_type: MealType | None = None,
) -> FoodParseResponse:
    """Parse a natural-language Turkish food description into structured nutrition items."""
    fallback_meal: MealType = default_meal_type or "snack"
    user_prompt = (
        f"Fallback meal_type if unspecified in text: {fallback_meal}\n"
        f"User meal text: {text}"
    )

    result = generate_structured_output(
        system_instruction=LOGGER_SYSTEM_INSTRUCTION,
        user_prompt=user_prompt,
        response_schema=FoodParseResponse,
        temperature=0.2,
    )

    normalized_items = [
        ParsedFoodItem(
            food_name=item.food_name.strip()[:160],
            portion_desc=item.portion_desc.strip()[:120],
            meal_type=item.meal_type or fallback_meal,
            calories=max(0, int(round(item.calories))),
            protein_g=max(0.0, round(float(item.protein_g), 1)),
            carbs_g=max(0.0, round(float(item.carbs_g), 1)),
            fat_g=max(0.0, round(float(item.fat_g), 1)),
        )
        for item in result.items
        if item.food_name and item.food_name.strip()
    ]

    cleaned_note = result.note.strip() if isinstance(result.note, str) else None
    return FoodParseResponse(
        items=normalized_items,
        note=cleaned_note or None,
    )
