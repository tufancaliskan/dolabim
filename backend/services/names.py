"""Ürün adını ve birimi sözleşmedeki değerlere indirger."""

from schemas import FoodForm, StorageType, Unit

_TR = str.maketrans("ışğüöç", "isguoc")

_UNITS = {
    "adet": Unit.adet,
    "ad": Unit.adet,
    "g": Unit.g,
    "gr": Unit.g,
    "gram": Unit.g,
    "kg": Unit.kg,
    "kilo": Unit.kg,
    "ml": Unit.ml,
    "mililitre": Unit.ml,
    "l": Unit.L,
    "lt": Unit.L,
    "litre": Unit.L,
    "liter": Unit.L,
    "yemek kasigi": Unit.yemek_kasigi,
    "yemek_kasigi": Unit.yemek_kasigi,
    "yk": Unit.yemek_kasigi,
    "cay kasigi": Unit.cay_kasigi,
    "cay_kasigi": Unit.cay_kasigi,
    "ck": Unit.cay_kasigi,
}

_STORAGE = {
    "fridge": StorageType.fridge,
    "freezer": StorageType.freezer,
    "pantry": StorageType.pantry,
    "buzdolabi": StorageType.fridge,
    "dolap": StorageType.fridge,
    "buzluk": StorageType.freezer,
    "dondurucu": StorageType.freezer,
    "kiler": StorageType.pantry,
}

_FORMS = {
    "fresh": FoodForm.fresh,
    "taze": FoodForm.fresh,
    "uht": FoodForm.uht,
    "frozen": FoodForm.frozen,
    "donuk": FoodForm.frozen,
    "shelf_stable": FoodForm.shelf_stable,
    "kiler": FoodForm.shelf_stable,
}


def normalize_name(name: str) -> str:
    """Türkçe büyük İ'yi birleşik karaktere düşürmeden sadeleştirir."""
    text = name.strip().replace("İ", "i").replace("I", "ı")
    text = text.lower().translate(_TR)
    return " ".join(text.split())


def coerce_unit(value: str | None) -> Unit:
    if not value:
        return Unit.adet
    key = normalize_name(value).replace("_", " ")
    compact = key.replace(" ", "_")
    return _UNITS.get(key) or _UNITS.get(compact) or Unit.adet


def coerce_storage(value: str | None) -> StorageType:
    if not value:
        return StorageType.fridge
    return _STORAGE.get(normalize_name(value), StorageType.fridge)


def coerce_form(value: str | None) -> FoodForm:
    if not value:
        return FoodForm.fresh
    return _FORMS.get(normalize_name(value), FoodForm.fresh)
