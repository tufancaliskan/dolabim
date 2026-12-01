"""AI servisi kapalıyken onay listesinin boş kalmaması için dar yedek.

Asıl ayrıştırma ai-service içindedir. Bu kopya yalnızca bağlantı hatasında çalışır.
"""

import re

from schemas import FoodForm, ParseOut, ParseSource, ParsedFoodItem, RejectedItem, StorageType, Unit
from services.names import normalize_name

_NON_FOOD = (
    "deterjan",
    "sampuan",
    "poset",
    "pecete",
    "pil",
    "batarya",
    "camasir",
    "bulasik",
    "mendil",
    "kablo",
)

# Uzun eşleşmeler önce: "pul biber" , "biber"den önce gelmeli.
_FOODS: list[tuple[tuple[str, ...], str, Unit, StorageType, FoodForm, int, float]] = [
    (("kirmizi mercimek",), "Kırmızı mercimek", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 365, 200),
    (("tavuk gogsu", "tavuk"), "Tavuk göğsü", Unit.g, StorageType.fridge, FoodForm.fresh, 3, 500),
    (("pul biber",), "Pul biber", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 365, 50),
    (("karabiber",), "Karabiber", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 730, 20),
    (("domates",), "Domates", Unit.kg, StorageType.fridge, FoodForm.fresh, 7, 1),
    (("yumurta",), "Yumurta", Unit.adet, StorageType.fridge, FoodForm.fresh, 21, 10),
    (("sut",), "Süt", Unit.L, StorageType.fridge, FoodForm.fresh, 5, 1),
    (("salca",), "Salça", Unit.g, StorageType.fridge, FoodForm.fresh, 30, 100),
    (("sogan",), "Soğan", Unit.adet, StorageType.pantry, FoodForm.shelf_stable, 30, 1),
    (("sarimsak",), "Sarımsak", Unit.adet, StorageType.pantry, FoodForm.shelf_stable, 30, 1),
    (("yag",), "Yağ", Unit.L, StorageType.pantry, FoodForm.shelf_stable, 365, 1),
    (("tuz",), "Tuz", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 1825, 100),
    (("makarna",), "Makarna", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 365, 500),
    (("yogurt",), "Yoğurt", Unit.g, StorageType.fridge, FoodForm.fresh, 10, 500),
    (("biber",), "Biber", Unit.adet, StorageType.fridge, FoodForm.fresh, 7, 1),
]


def _unit_from_text(text: str) -> Unit | None:
    if re.search(r"\b(kg|kilo)\b", text):
        return Unit.kg
    if re.search(r"\b(ml)\b", text):
        return Unit.ml
    if re.search(r"\b(lt|litre|l)\b", text):
        return Unit.L
    if re.search(r"\b(gr|gram|g)\b", text):
        return Unit.g
    if re.search(r"\b(adet|ad)\b", text):
        return Unit.adet
    return None


def parse_text(text: str, source: ParseSource) -> ParseOut:
    items: list[ParsedFoodItem] = []
    rejected: list[RejectedItem] = []
    seen: set[str] = set()
    parts = re.split(r"[\n,;]+|\s+ve\s+", text)
    for part in parts:
        cleaned = part.strip(" .-\t")
        if not cleaned:
            continue
        key = normalize_name(cleaned)
        if any(word in key for word in _NON_FOOD):
            rejected.append(RejectedItem(raw_name=cleaned, reason="Gıda dışı ürün"))
            continue
        matched = next((food for food in _FOODS if any(needle in key for needle in food[0])), None)
        if matched is None:
            rejected.append(RejectedItem(raw_name=cleaned, reason="Tanınmayan satır"))
            continue
        _, name, default_unit, storage, form, days, default_qty = matched
        if name in seen:
            continue
        seen.add(name)
        number = re.search(r"(\d+(?:[.,]\d+)?)", key)
        quantity = float(number.group(1).replace(",", ".")) if number else default_qty
        unit = _unit_from_text(key) or default_unit
        if "uht" in key:
            form = FoodForm.uht
            storage = StorageType.pantry
            days = max(days, 90)
        if "donuk" in key or "frozen" in key:
            form = FoodForm.frozen
            storage = StorageType.freezer
            days = max(days, 60)
        items.append(
            ParsedFoodItem(
                name=name,
                quantity=quantity or default_qty,
                unit=unit,
                storage_type=storage,
                form=form,
                estimated_shelf_life_days=days,
            )
        )
    return ParseOut(source=source, transcript=text.strip(), items=items, rejected_items=rejected)
