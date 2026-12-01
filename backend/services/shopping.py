"""Tarif miktarı ile dolap stoğunun farkını aynı birim ailesinde hesaplar."""

import math

from sqlalchemy.orm import Session

from models import PantryItem, Recipe, ShoppingListItem, User
from schemas import CoveredIngredient, Unit
from services.names import coerce_unit, normalize_name

_MASS = {"g": 1.0, "kg": 1000.0}
_VOLUME = {"ml": 1.0, "L": 1000.0}


def _to_base(quantity: float, unit: str) -> tuple[float, str]:
    if unit in _MASS:
        return quantity * _MASS[unit], "g"
    if unit in _VOLUME:
        return quantity * _VOLUME[unit], "ml"
    return quantity, unit


def _from_base(quantity: float, base_unit: str, target: str) -> float | None:
    if base_unit == target:
        return quantity
    if base_unit == "g" and target == "kg":
        return quantity / 1000
    if base_unit == "ml" and target == "L":
        return quantity / 1000
    return None


def _round_amount(quantity: float, unit: str) -> float:
    if unit == Unit.adet.value:
        return float(math.ceil(quantity - 1e-9))
    return round(quantity, 2)


def _stock(db: Session, user: User) -> dict[str, dict[str, float]]:
    buckets: dict[str, dict[str, float]] = {}
    rows = db.query(PantryItem).filter(PantryItem.user_id == user.id).all()
    for row in rows:
        amount, base = _to_base(row.quantity, row.unit)
        family = buckets.setdefault(row.normalized_name, {})
        family[base] = family.get(base, 0) + amount
    return buckets


def calculate_missing(db: Session, user: User, recipe: Recipe) -> tuple[list[ShoppingListItem], list[CoveredIngredient]]:
    stock = _stock(db, user)
    added: list[ShoppingListItem] = []
    covered: list[CoveredIngredient] = []

    for ingredient in recipe.ingredients:
        key = normalize_name(ingredient.name)
        need_amount, need_base = _to_base(ingredient.quantity, ingredient.unit)
        family = stock.get(key, {})
        have_base = family.get(need_base)

        if have_base is None:
            # Birim ailesi uymuyorsa eldeki stok eksikten düşülmez.
            missing = ingredient.quantity
            unit = ingredient.unit
        elif have_base + 1e-6 >= need_amount:
            have_display = _from_base(have_base, need_base, ingredient.unit)
            covered.append(
                CoveredIngredient(
                    name=ingredient.name,
                    needed=ingredient.quantity,
                    have=round(have_display if have_display is not None else have_base, 2),
                    unit=coerce_unit(ingredient.unit),
                )
            )
            continue
        else:
            short = need_amount - have_base
            converted = _from_base(short, need_base, ingredient.unit)
            missing = converted if converted is not None else short
            unit = ingredient.unit if converted is not None else need_base

        missing = _round_amount(missing, unit)
        if missing <= 0:
            continue

        existing = (
            db.query(ShoppingListItem)
            .filter(
                ShoppingListItem.user_id == user.id,
                ShoppingListItem.normalized_name == key,
                ShoppingListItem.checked.is_(False),
            )
            .one_or_none()
        )
        if existing:
            existing.quantity = missing
            existing.unit = unit
            existing.recipe_id = recipe.id
            existing.name = ingredient.name
            added.append(existing)
            continue

        row = ShoppingListItem(
            user_id=user.id,
            recipe_id=recipe.id,
            name=ingredient.name,
            normalized_name=key,
            quantity=missing,
            unit=unit,
            checked=False,
        )
        db.add(row)
        added.append(row)

    db.flush()
    return added, covered
