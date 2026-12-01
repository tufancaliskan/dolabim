"""Tarif listesi yerelde skorlanır. AI yalnızca üretim ve revizyon için çağrılır."""

import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import Recipe, User
from schemas import DietFilter, IngredientOut, ReviseIn, ReviseOut, SuggestionsOut
from services import ai_client
from services.names import coerce_unit
from services.recipes import ingredient_payload, save_generated, suggest
from routers.deps import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/recipes", tags=["recipes"])

_NOTES = {
    DietFilter.high_protein: "Protein kaynağını porsiyonun merkezine alın, garnitürü azaltın.",
    DietFilter.low_fat: "Kızartma yağını bir tatlı kaşığına indirin veya fırına çevirin.",
    DietFilter.low_carb: "Nişastalı garnitürü sebze ile değiştirin.",
    DietFilter.vegan: "Et, süt ve yumurtayı bakliyat veya tofu ile değiştirin.",
}


def _own_recipe(db: Session, recipe_id: int) -> Recipe:
    recipe = db.get(Recipe, recipe_id)
    if recipe is None:
        raise HTTPException(status_code=404, detail="Tarif bulunamadı")
    return recipe


@router.get("/suggestions", response_model=SuggestionsOut)
def suggestions(
    diet: DietFilter = Query(default=DietFilter.none),
    generate: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SuggestionsOut:
    if generate:
        current = suggest(db, user, DietFilter.none)
        payload = {
            "diet": diet.value,
            "urgent_items": current.urgent_items,
            "expiring_soon_items": current.expiring_soon_items,
            "pantry_items": current.urgent_items + current.expiring_soon_items,
        }
        try:
            drafts = ai_client.suggest_recipes(payload)
            save_generated(db, drafts)
            db.commit()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Tarif üretimi atlandı: %s", exc)
            db.rollback()
    return suggest(db, user, diet)


@router.post("/{recipe_id}/revise", response_model=ReviseOut)
def revise(
    recipe_id: int,
    body: ReviseIn,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReviseOut:
    if body.diet is DietFilter.none:
        raise HTTPException(status_code=400, detail="Bir beslenme hedefi seçin")
    recipe = _own_recipe(db, recipe_id)
    payload = {
        "diet": body.diet.value,
        "recipe": {
            "title": recipe.title,
            "description": recipe.description,
            "instructions": recipe.instructions,
            "ingredients": ingredient_payload(recipe),
        },
    }
    try:
        revised = ai_client.revise_recipe(payload)
        ingredients = [
            IngredientOut(
                name=str(item.get("name") or "").strip(),
                quantity=float(item.get("quantity") or 1),
                unit=coerce_unit(str(item.get("unit") or "adet")),
            )
            for item in revised.get("ingredients") or []
            if str(item.get("name") or "").strip()
        ]
        return ReviseOut(
            recipe_id=recipe.id,
            diet=body.diet,
            title=str(revised.get("title") or recipe.title),
            description=str(revised.get("description") or recipe.description),
            instructions=str(revised.get("instructions") or recipe.instructions),
            ingredients=ingredients or [IngredientOut(name=row.name, quantity=row.quantity, unit=coerce_unit(row.unit)) for row in recipe.ingredients],
            notes=str(revised.get("notes") or ""),
            source=str(revised.get("source") or "llm"),
        )
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Tarif revizyonu yedeğe düştü: %s", exc)
        return ReviseOut(
            recipe_id=recipe.id,
            diet=body.diet,
            title=recipe.title,
            description=recipe.description,
            instructions=recipe.instructions,
            ingredients=[
                IngredientOut(name=row.name, quantity=row.quantity, unit=coerce_unit(row.unit))
                for row in recipe.ingredients
            ],
            notes=_NOTES[body.diet],
            source="fallback",
        )
