"""Tarif üretme ve uyarlama motoru."""

from prompts import REVISE_SYSTEM_PROMPT, SUGGEST_SYSTEM_PROMPT
from schemas import (
    AllergenCheckOut,
    IngredientIn,
    RecipeDraft,
    ReviseIn,
    ReviseOut,
    SuggestIn,
    SuggestOut,
    Unit,
)
from services.allergen_guard import expand_allergies, filter_safe_items, verify_recipe_allergens
from services.llm import complete_json

_DEFAULT_IMAGES: dict[str, str] = {
    "breakfast": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
    "meat": "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=800&q=80",
    "poultry": "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
    "snack": "https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80",
    "main": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
}


def _resolve_image_url(title: str, category: str, ingredients: list[IngredientIn]) -> str:
    cat_norm = category.lower()
    joined = f"{title} {cat_norm} {' '.join(i.name for i in ingredients)}".lower()

    if "kahvalt" in cat_norm:
        return _DEFAULT_IMAGES["breakfast"]
    if "aperatif" in cat_norm:
        return _DEFAULT_IMAGES["snack"]
    if any(k in joined for k in ("kıyma", "kiyma", "et", "kuşbaşı", "kusbasi")):
        return _DEFAULT_IMAGES["meat"]
    if any(k in joined for k in ("tavuk", "hindi")):
        return _DEFAULT_IMAGES["poultry"]
    return _DEFAULT_IMAGES["main"]


def _coerce_unit(value: str | None) -> Unit:
    mapping = {
        "adet": Unit.adet,
        "g": Unit.g,
        "gr": Unit.g,
        "kg": Unit.kg,
        "ml": Unit.ml,
        "l": Unit.L,
        "lt": Unit.L,
        "yemek_kasigi": Unit.yemek_kasigi,
        "cay_kasigi": Unit.cay_kasigi,
    }
    if not value:
        return Unit.g
    return mapping.get(value.strip().lower(), Unit.g)


def _format_steps(raw_instructions: str, fallback_lines: list[str]) -> str:
    cleaned = raw_instructions.strip()
    if cleaned:
        lines = [line.strip() for line in cleaned.splitlines() if line.strip()]
        if len(lines) > 1:
            formatted = []
            for idx, line in enumerate(lines[:7], start=1):
                stripped = line.lstrip("0123456789.-) ").strip()
                formatted.append(f"{idx}. {stripped}")
            return "\n".join(formatted)
        return cleaned
    return "\n".join(f"{idx}. {line}" for idx, line in enumerate(fallback_lines, start=1))


def _finalize_draft(draft: RecipeDraft, allergies: list[str], diet: str) -> RecipeDraft:
    diet_tags = list(draft.diet_tags)
    if diet and diet != "none" and diet not in diet_tags:
        diet_tags.append(diet)
    check = verify_recipe_allergens(draft, allergies)
    image_url = draft.image_url or _resolve_image_url(draft.title, draft.category, draft.ingredients)
    return draft.model_copy(
        update={
            "diet_tags": diet_tags,
            "allergen_check": check,
            "image_url": image_url,
        }
    )


def mock_suggest(payload: SuggestIn) -> SuggestOut:
    prioritized = [*payload.urgent_items, *payload.expiring_soon_items, *payload.pantry_items]
    safe_pool = filter_safe_items(prioritized, payload.allergies)
    main_item = safe_pool[0] if safe_pool else "Domates"
    second_item = safe_pool[1] if len(safe_pool) > 1 else "Soğan"

    cat = payload.category.strip() or "Akşam Yemeği"
    minutes = min(payload.max_minutes, 15 if "kahvalt" in cat.lower() or "aperatif" in cat.lower() else 25)

    ingredients = [
        IngredientIn(name=main_item, quantity=200 if "kıyma" in main_item.lower() else 2, unit=Unit.g if "kıyma" in main_item.lower() else Unit.adet),
        IngredientIn(name=second_item, quantity=1, unit=Unit.adet),
        IngredientIn(name="Zeytinyağı", quantity=15, unit=Unit.ml),
        IngredientIn(name="Tuz", quantity=3, unit=Unit.g),
    ]
    safe_ingredients = [ing for ing in ingredients if filter_safe_items([ing.name], payload.allergies)]
    if not safe_ingredients:
        safe_ingredients = [IngredientIn(name="Domates", quantity=2, unit=Unit.adet)]

    if "kahvalt" in cat.lower():
        title = f"{main_item} ile Pratik Kahvaltı Tabağı"
        desc = f"Raf ömrünü değerlendirmek için {main_item} öne çıkan, kısa sürede hazırlanan kahvaltılık."
        steps = [
            "Tavaya zeytinyağını alıp ısıtın.",
            f"{second_item} ve {main_item} malzemelerini ekleyip orta ateşte kavurun.",
            "Tuzunu ekleyip kıvam alınca ocaktan alın.",
            "Sıcak servis edin, afiyet olsun.",
        ]
    elif "aperatif" in cat.lower():
        title = f"{main_item} & {second_item} Tavada Aperatif"
        desc = f"Atıştırmalık veya ara öğün için {main_item} ile hazırlanan hızlı tarif."
        steps = [
            f"{main_item} ve {second_item} malzemelerini küçük parçalar halinde hazırlayın.",
            "Tavada yağ ile kısa sürede soteleyin.",
            "Baharatını ekleyip sıcak olarak sunun, afiyet olsun.",
        ]
    else:
        title = f"{main_item} ve {second_item} ile Ev Yemeği"
        desc = f"Dolaptaki {main_item} ürününü israf etmeden değerlendiren sade {cat.lower()} tarifi."
        steps = [
            "Tencere veya tavaya yağı ekleyip ısıtın.",
            f"{second_item} ekleyip diriliğini kaybedene kadar kavurun.",
            f"{main_item} ilave edip suyunu çekene kadar pişirin.",
            "Tuzunu ayarlayıp sıcak servis edin, afiyet olsun.",
        ]

    draft = RecipeDraft(
        title=title,
        description=desc,
        instructions="\n".join(steps),
        category=cat,
        prep_minutes=minutes,
        diet_tags=[],
        ingredients=safe_ingredients,
        image_url=_resolve_image_url(title, cat, safe_ingredients),
    )
    return SuggestOut(recipes=[_finalize_draft(draft, payload.allergies, payload.diet)])


def suggest_recipes(payload: SuggestIn) -> SuggestOut:
    blocked = expand_allergies(payload.allergies)
    user_prompt = (
        f"Kategori: {payload.category}\n"
        f"Maksimum süre (dk): {payload.max_minutes}\n"
        f"Diyet: {payload.diet}\n"
        f"Alerjiler: {', '.join(payload.allergies) or 'yok'}\n"
        f"Yasaklı türevler (kesinlikle kullanma): {', '.join(blocked) or 'yok'}\n"
        f"Raf ömrü kritik / acil ürünler (öncelikli değerlendir): {', '.join(payload.urgent_items) or 'yok'}\n"
        f"Yakında bitecek ürünler: {', '.join(payload.expiring_soon_items) or 'yok'}\n"
        f"Kiler / diğer malzemeler: {', '.join(payload.pantry_items) or 'yok'}\n"
    )
    data = complete_json(SUGGEST_SYSTEM_PROMPT, user_prompt)
    if not data or not isinstance(data.get("recipes"), list):
        return mock_suggest(payload)

    recipes: list[RecipeDraft] = []
    for raw in data["recipes"]:
        if not isinstance(raw, dict):
            continue
        raw_ings = raw.get("ingredients") if isinstance(raw.get("ingredients"), list) else []
        ingredients: list[IngredientIn] = []
        for item in raw_ings:
            if not isinstance(item, dict) or not item.get("name"):
                continue
            try:
                qty = float(item.get("quantity") or 1)
            except (TypeError, ValueError):
                qty = 1.0
            if qty <= 0:
                qty = 1.0
            note_val = item.get("notes")
            ingredients.append(
                IngredientIn(
                    name=str(item["name"]).strip(),
                    quantity=qty,
                    unit=_coerce_unit(str(item.get("unit") or "")),
                    notes=str(note_val).strip() if note_val else None,
                )
            )

        if not ingredients:
            continue

        try:
            prep = int(raw.get("prep_minutes") or payload.max_minutes)
        except (TypeError, ValueError):
            prep = payload.max_minutes
        prep = max(5, min(prep, payload.max_minutes))

        cat_val = str(raw.get("category") or payload.category).strip()
        title_val = str(raw.get("title") or "Ev Usulü Tarif").strip()
        desc_val = str(raw.get("description") or "Dolaptaki malzemelerle hazırlanan pratik tarif.").strip()
        steps_val = _format_steps(
            str(raw.get("instructions") or ""),
            ["Malzemeleri hazırlayın.", "Uygun tavada pişirin.", "Sıcak servis edin, afiyet olsun."],
        )

        draft = RecipeDraft(
            title=title_val,
            description=desc_val,
            instructions=steps_val,
            category=cat_val,
            prep_minutes=prep,
            diet_tags=[str(t) for t in (raw.get("diet_tags") or []) if t],
            ingredients=ingredients,
            image_url=_resolve_image_url(title_val, cat_val, ingredients),
        )
        recipes.append(_finalize_draft(draft, payload.allergies, payload.diet))

    if not recipes:
        return mock_suggest(payload)
    return SuggestOut(recipes=recipes)


def mock_revise(payload: ReviseIn) -> ReviseOut:
    safe_ingredients = [
        ing for ing in payload.recipe.ingredients if filter_safe_items([ing.name], payload.allergies)
    ] or list(payload.recipe.ingredients)

    updated = payload.recipe.model_copy(
        update={
            "ingredients": safe_ingredients,
            "image_url": payload.recipe.image_url
            or _resolve_image_url(payload.recipe.title, payload.recipe.category, safe_ingredients),
        }
    )
    finalized = _finalize_draft(updated, payload.allergies, payload.diet)
    return ReviseOut(
        recipe=finalized,
        notes="Seçilen alerji ve beslenme kurallarına göre tarif güncellendi.",
        allergen_check=finalized.allergen_check,
    )


def revise_recipe(payload: ReviseIn) -> ReviseOut:
    blocked = expand_allergies(payload.allergies)
    user_prompt = (
        f"Diyet: {payload.diet}\n"
        f"Alerjiler: {', '.join(payload.allergies) or 'yok'}\n"
        f"Yasaklı türevler: {', '.join(blocked) or 'yok'}\n"
        f"Mevcut tarif JSON: {payload.recipe.model_dump_json()}"
    )
    data = complete_json(REVISE_SYSTEM_PROMPT, user_prompt)
    if not data or not isinstance(data, dict):
        return mock_revise(payload)

    raw_ings = data.get("ingredients") if isinstance(data.get("ingredients"), list) else []
    ingredients: list[IngredientIn] = []
    for item in raw_ings:
        if not isinstance(item, dict) or not item.get("name"):
            continue
        try:
            qty = float(item.get("quantity") or 1)
        except (TypeError, ValueError):
            qty = 1.0
        if qty <= 0:
            qty = 1.0
        note_val = item.get("notes")
        ingredients.append(
            IngredientIn(
                name=str(item["name"]).strip(),
                quantity=qty,
                unit=_coerce_unit(str(item.get("unit") or "")),
                notes=str(note_val).strip() if note_val else None,
            )
        )

    if not ingredients:
        return mock_revise(payload)

    cat_val = str(data.get("category") or payload.recipe.category).strip()
    title_val = str(data.get("title") or payload.recipe.title).strip()
    draft = RecipeDraft(
        title=title_val,
        description=str(data.get("description") or payload.recipe.description).strip(),
        instructions=_format_steps(
            str(data.get("instructions") or payload.recipe.instructions),
            ["Malzemeleri hazırlayın.", "Pişirin.", "Servis edin, afiyet olsun."],
        ),
        category=cat_val,
        prep_minutes=int(data.get("prep_minutes") or payload.recipe.prep_minutes),
        diet_tags=[str(t) for t in (data.get("diet_tags") or []) if t],
        ingredients=ingredients,
        allergen_check=AllergenCheckOut(),
        image_url=_resolve_image_url(title_val, cat_val, ingredients),
    )
    finalized = _finalize_draft(draft, payload.allergies, payload.diet)
    notes = str(data.get("notes") or "Tarif kurallara göre güncellendi.").strip()
    return ReviseOut(recipe=finalized, notes=notes, allergen_check=finalized.allergen_check)