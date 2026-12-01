"""Acil malzeme örtüşmesini diyete göre yerelde skorlar."""

from sqlalchemy.orm import Session

from models import PantryItem, Recipe, RecipeIngredient, User
from schemas import DietFilter, IngredientOut, RecipeOut, SuggestionsOut, Unit
from services.names import coerce_unit, normalize_name
from services.pantry import refresh_status

_URGENT = "urgent"
_SOON = "expiring_soon"
_ALLOWED = {item.value for item in DietFilter if item is not DietFilter.none}


def _names(items: list[PantryItem], status: str) -> set[str]:
    return {item.normalized_name for item in items if item.freshness_status == status}


def _diet_tags(raw: list) -> list[DietFilter]:
    tags: list[DietFilter] = []
    for value in raw or []:
        if value in _ALLOWED:
            tags.append(DietFilter(value))
    return tags


def _ingredient_out(row: RecipeIngredient) -> IngredientOut:
    return IngredientOut(name=row.name, quantity=row.quantity, unit=coerce_unit(row.unit))


def score_recipe(recipe: Recipe, pantry_names: set[str], urgent: set[str], soon: set[str]) -> RecipeOut:
    matched_urgent = [row.name for row in recipe.ingredients if normalize_name(row.name) in urgent]
    matched_soon = [row.name for row in recipe.ingredients if normalize_name(row.name) in soon]
    pantry_hits = sum(1 for row in recipe.ingredients if normalize_name(row.name) in pantry_names)
    score = len(matched_urgent) * 100 + len(matched_soon) * 40 + pantry_hits * 5
    return RecipeOut(
        id=recipe.id,
        title=recipe.title,
        description=recipe.description,
        instructions=recipe.instructions,
        diet_tags=_diet_tags(recipe.diet_tags),
        ingredients=[_ingredient_out(row) for row in recipe.ingredients],
        score=score,
        uses_urgent=bool(matched_urgent),
        matched_urgent_ingredients=matched_urgent,
        matched_expiring_ingredients=matched_soon,
        source=recipe.source,
    )


def suggest(db: Session, user: User, diet: DietFilter) -> SuggestionsOut:
    items = db.query(PantryItem).filter(PantryItem.user_id == user.id).all()
    for item in items:
        refresh_status(item)
    urgent = _names(items, _URGENT)
    soon = _names(items, _SOON)
    pantry_names = {item.normalized_name for item in items}

    ranked: list[RecipeOut] = []
    for recipe in db.query(Recipe).all():
        tags = set(recipe.diet_tags or [])
        if diet is not DietFilter.none and diet.value not in tags:
            continue
        ranked.append(score_recipe(recipe, pantry_names, urgent, soon))

    ranked.sort(key=lambda recipe: (recipe.uses_urgent, bool(recipe.matched_expiring_ingredients), recipe.score), reverse=True)
    return SuggestionsOut(
        diet=diet,
        urgent_items=[item.name for item in items if item.freshness_status == _URGENT],
        expiring_soon_items=[item.name for item in items if item.freshness_status == _SOON],
        recipes=ranked,
    )


def save_generated(db: Session, drafts: list[dict]) -> list[Recipe]:
    """AI taslaklarını katalogda aynı başlık yoksa kaydeder."""
    saved: list[Recipe] = []
    for draft in drafts:
        title = str(draft.get("title") or "").strip()
        if not title:
            continue
        exists = db.query(Recipe).filter(Recipe.title == title).one_or_none()
        if exists:
            saved.append(exists)
            continue
        tags = [tag for tag in draft.get("diet_tags") or [] if tag in _ALLOWED]
        recipe = Recipe(
            title=title,
            description=str(draft.get("description") or ""),
            instructions=str(draft.get("instructions") or ""),
            diet_tags=tags,
            source="generated",
        )
        for index, ingredient in enumerate(draft.get("ingredients") or []):
            name = str(ingredient.get("name") or "").strip()
            if not name:
                continue
            recipe.ingredients.append(
                RecipeIngredient(
                    name=name,
                    quantity=float(ingredient.get("quantity") or 1),
                    unit=coerce_unit(str(ingredient.get("unit") or "adet")).value,
                    position=index,
                )
            )
        db.add(recipe)
        saved.append(recipe)
    db.flush()
    return saved


def ingredient_payload(recipe: Recipe) -> list[dict]:
    return [
        {"name": row.name, "quantity": row.quantity, "unit": coerce_unit(row.unit).value}
        for row in recipe.ingredients
    ]
