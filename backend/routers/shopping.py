"""Eksik malzeme hesabı ve market listesinde işaretleme."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import Recipe, ShoppingListItem, User
from schemas import (
    ShoppingCalculateIn,
    ShoppingCalculateOut,
    ShoppingCheckIn,
    ShoppingItemOut,
    ShoppingListOut,
)
from services.shopping import calculate_missing
from routers.deps import get_current_user

router = APIRouter(prefix="/shopping-list", tags=["shopping"])


@router.get("", response_model=ShoppingListOut)
def list_items(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ShoppingListOut:
    rows = (
        db.query(ShoppingListItem)
        .filter(ShoppingListItem.user_id == user.id)
        .order_by(ShoppingListItem.checked.asc(), ShoppingListItem.id.desc())
        .all()
    )
    return ShoppingListOut(items=[ShoppingItemOut.model_validate(row) for row in rows])


@router.post("/calculate", response_model=ShoppingCalculateOut)
def calculate(
    body: ShoppingCalculateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShoppingCalculateOut:
    recipe = db.get(Recipe, body.recipe_id)
    if recipe is None:
        raise HTTPException(status_code=404, detail="Tarif bulunamadı")
    added, covered = calculate_missing(db, user, recipe)
    db.commit()
    for row in added:
        db.refresh(row)
    return ShoppingCalculateOut(
        recipe_id=recipe.id,
        added=[ShoppingItemOut.model_validate(row) for row in added],
        already_in_pantry=covered,
    )


@router.patch("/{item_id}", response_model=ShoppingItemOut)
def check_item(
    item_id: int,
    body: ShoppingCheckIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShoppingListItem:
    item = db.get(ShoppingListItem, item_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(status_code=404, detail="Liste kalemi bulunamadı")
    item.checked = body.checked
    db.commit()
    db.refresh(item)
    return item
