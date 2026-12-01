"""Dolaba yazmadan önce raf ömrünü sözlük ve AI tahmininden seçer."""

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from models import PantryItem, ShelfLifeDictionary, User
from schemas import FoodForm, ParsedFoodItem, StorageType
from seed import ONBOARDING_BASKET
from services.freshness import compute_freshness, fresh_until
from services.names import normalize_name

_FALLBACK_DAYS = 7
_FROZEN_BONUS_DAYS = 60


def refresh_status(item: PantryItem) -> PantryItem:
    status = compute_freshness(item.estimated_fresh_until).value
    if item.freshness_status != status:
        item.freshness_status = status
    return item


def _dictionary_days(db: Session, name: str) -> int | None:
    needle = normalize_name(name)
    row = (
        db.query(ShelfLifeDictionary)
        .filter(ShelfLifeDictionary.normalized_name == needle)
        .one_or_none()
    )
    if row:
        return row.shelf_life_days
    # Tam ad yoksa sözlükteki daha kısa adın geçmesini kabul et: "salkım domates" → domates.
    # Kısa ad uzun adın içinde geçmeli; tersi "biber" / "pul biber" karışıklığını önler.
    rows = db.query(ShelfLifeDictionary).all()
    rows.sort(key=lambda entry: len(entry.normalized_name), reverse=True)
    for entry in rows:
        if entry.normalized_name and entry.normalized_name in needle:
            return entry.shelf_life_days
    return None


def resolve_shelf_life_days(db: Session, item: ParsedFoodItem) -> int:
    """Taze üründe sözlük esastır. UHT, kiler ve donukta form tahmini sözlüğü ezer.

    Donuk tahmini yoksa buzdolabı ömrüne 60 gün eklenir. Hiçbiri yoksa 7 gündür.
    """
    hinted = item.estimated_shelf_life_days or 0
    dictionary = _dictionary_days(db, item.name)
    frozen = item.form == FoodForm.frozen or item.storage_type == StorageType.freezer
    if frozen:
        if hinted > 0:
            return hinted
        if dictionary is not None:
            return dictionary + _FROZEN_BONUS_DAYS
        return _FROZEN_BONUS_DAYS
    if item.form in (FoodForm.uht, FoodForm.shelf_stable) and hinted > 0:
        return hinted
    if dictionary is not None:
        return dictionary
    if hinted > 0:
        return hinted
    return _FALLBACK_DAYS


def add_parsed_item(db: Session, user: User, item: ParsedFoodItem) -> PantryItem:
    added = datetime.utcnow()
    days = resolve_shelf_life_days(db, item)
    until = fresh_until(added.date(), days)
    frozen = item.form == FoodForm.frozen or item.storage_type == StorageType.freezer
    storage = StorageType.freezer.value if frozen else item.storage_type.value
    row = PantryItem(
        user_id=user.id,
        name=item.name.strip(),
        normalized_name=normalize_name(item.name),
        quantity=item.quantity,
        unit=item.unit.value,
        storage_type=storage,
        is_frozen=frozen,
        added_at=added,
        estimated_fresh_until=until,
        freshness_status=compute_freshness(until).value,
    )
    db.add(row)
    return row


def add_onboarding_basket(db: Session, user: User) -> tuple[list[PantryItem], list[str]]:
    existing = {
        row.normalized_name
        for row in db.query(PantryItem).filter(PantryItem.user_id == user.id).all()
    }
    created: list[PantryItem] = []
    skipped: list[str] = []
    for name, quantity, unit, storage in ONBOARDING_BASKET:
        if normalize_name(name) in existing:
            skipped.append(name)
            continue
        created.append(
            add_parsed_item(
                db,
                user,
                ParsedFoodItem(
                    name=name,
                    quantity=quantity,
                    unit=unit,
                    storage_type=storage,
                    form=FoodForm.shelf_stable if storage == "pantry" else FoodForm.fresh,
                    estimated_shelf_life_days=0,
                ),
            )
        )
    return created, skipped


def freeze_item(item: PantryItem) -> bool:
    """True dönerse ürün zaten donuktu ve tarih değiştirilmedi."""
    if item.is_frozen:
        refresh_status(item)
        return True
    item.is_frozen = True
    item.storage_type = StorageType.freezer.value
    item.estimated_fresh_until = item.estimated_fresh_until + timedelta(days=_FROZEN_BONUS_DAYS)
    refresh_status(item)
    return False
