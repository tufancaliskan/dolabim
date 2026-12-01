"""Acil malzemeyi kullanan tarif taslağı. Anahtar varsa LLM, yoksa şablon."""

import json

from prompts import RECIPE_SYSTEM_PROMPT, REVISE_SYSTEM_PROMPT
from schemas import IngredientIn, RecipeDraft, ReviseOut, SuggestIn, SuggestOut
from services.llm import complete_json

_DIET_NOTES = {
    "high_protein": "Protein kaynağı öne alındı, garnitür azaltıldı.",
    "low_fat": "Yağ miktarı düşürüldü, pişirme fırına çevrilebilir.",
    "low_carb": "Nişastalı garnitür sebzeyle değiştirildi.",
    "vegan": "Hayvansal ürünler bakliyat veya sebzeyle değiştirildi.",
}

_ANIMAL = ("tavuk", "et", "kıyma", "kiyma", "süt", "sut", "yumurta", "peynir", "kaşar", "yoğurt", "yogurt", "tereyağ", "tereyag", "balık", "balik")


def _drafts_from_llm(payload: dict | None) -> list[RecipeDraft]:
    if not payload:
        return []
    drafts: list[RecipeDraft] = []
    for raw in payload.get("recipes") or []:
        if not isinstance(raw, dict) or not str(raw.get("title") or "").strip():
            continue
        ingredients = []
        for item in raw.get("ingredients") or []:
            if isinstance(item, dict) and str(item.get("name") or "").strip():
                ingredients.append(
                    IngredientIn(
                        name=str(item["name"]).strip(),
                        quantity=float(item.get("quantity") or 1),
                        unit=str(item.get("unit") or "adet"),
                    )
                )
        if not ingredients:
            continue
        drafts.append(
            RecipeDraft(
                title=str(raw["title"]).strip(),
                description=str(raw.get("description") or ""),
                instructions=str(raw.get("instructions") or ""),
                diet_tags=[str(tag) for tag in raw.get("diet_tags") or []],
                ingredients=ingredients,
            )
        )
    return drafts


def mock_suggest(body: SuggestIn) -> SuggestOut:
    focus = (body.urgent_items or body.expiring_soon_items or body.pantry_items or ["Sebze"])[0]
    tags = [] if body.diet in ("", "none") else [body.diet]
    side = "Mercimek" if body.diet == "vegan" else "Yoğurt"
    return SuggestOut(
        recipes=[
            RecipeDraft(
                title=f"{focus} ile akşam tavası",
                description=f"Dolapta bekleyen {focus} bugün bitsin diye kısa bir tava.",
                instructions=f"{focus} ürününü doğrayın. Soğan ve yağla 12 dakika soteleyin, tuzlayıp sıcak servis edin.",
                diet_tags=tags,
                ingredients=[
                    IngredientIn(name=focus, quantity=1, unit="adet"),
                    IngredientIn(name="Soğan", quantity=1, unit="adet"),
                    IngredientIn(name="Yağ", quantity=15, unit="ml"),
                    IngredientIn(name="Tuz", quantity=2, unit="g"),
                ],
            ),
            RecipeDraft(
                title=f"{focus} ve {side.lower()} kasesi",
                description="Acil ürünü ikinci bir öğüne yaymadan bitiren küçük porsiyon.",
                instructions=f"{focus} ürününü haşlayın veya soteleyin. {side} ile aynı kasede birleştirin.",
                diet_tags=tags,
                ingredients=[
                    IngredientIn(name=focus, quantity=1, unit="adet"),
                    IngredientIn(name=side, quantity=150, unit="g"),
                ],
            ),
        ]
    )


def suggest(body: SuggestIn) -> SuggestOut:
    payload = complete_json(RECIPE_SYSTEM_PROMPT, json.dumps(body.model_dump(), ensure_ascii=False))
    drafts = _drafts_from_llm(payload)
    if drafts:
        return SuggestOut(recipes=drafts[:2])
    return mock_suggest(body)


def _swap_animal(ingredients: list[IngredientIn]) -> list[IngredientIn]:
    swapped: list[IngredientIn] = []
    replaced = False
    for item in ingredients:
        key = item.name.lower()
        if any(word in key for word in _ANIMAL):
            if not replaced:
                swapped.append(IngredientIn(name="Kırmızı mercimek", quantity=200, unit="g"))
                replaced = True
            continue
        swapped.append(item)
    return swapped or [IngredientIn(name="Kırmızı mercimek", quantity=200, unit="g")]


def mock_revise(diet: str, recipe: RecipeDraft) -> ReviseOut:
    ingredients = _swap_animal(recipe.ingredients) if diet == "vegan" else list(recipe.ingredients)
    note = _DIET_NOTES.get(diet, "Hedefe göre elden geçirin.")
    return ReviseOut(
        title=recipe.title,
        description=recipe.description,
        instructions=f"{note} {recipe.instructions}".strip(),
        ingredients=ingredients,
        notes=note,
        source="fallback",
    )


def revise(diet: str, recipe: RecipeDraft) -> ReviseOut:
    payload = complete_json(
        REVISE_SYSTEM_PROMPT,
        json.dumps({"diet": diet, "recipe": recipe.model_dump()}, ensure_ascii=False),
    )
    if payload and payload.get("title"):
        ingredients = []
        for item in payload.get("ingredients") or []:
            if isinstance(item, dict) and str(item.get("name") or "").strip():
                ingredients.append(
                    IngredientIn(
                        name=str(item["name"]).strip(),
                        quantity=float(item.get("quantity") or 1),
                        unit=str(item.get("unit") or "adet"),
                    )
                )
        return ReviseOut(
            title=str(payload.get("title") or recipe.title),
            description=str(payload.get("description") or recipe.description),
            instructions=str(payload.get("instructions") or recipe.instructions),
            ingredients=ingredients or recipe.ingredients,
            notes=str(payload.get("notes") or ""),
            source="llm",
        )
    return mock_revise(diet, recipe)
