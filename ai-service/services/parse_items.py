"""Ham fiş veya ses metnini gıda JSON'una çevirir. Anahtar yoksa kural tabanlı mock."""

import re

from prompts import PARSE_SYSTEM_PROMPT
from schemas import FoodForm, ParseOut, ParseSource, ParsedFoodItem, RejectedItem, StorageType, Unit
from services.llm import complete_json

_TR = str.maketrans("ışğüöç", "isguoc")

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
    "sakiz",
)

# Uzun adlar kısa adlardan önce denenir.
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
    (("tereyagi",), "Tereyağı", Unit.g, StorageType.fridge, FoodForm.fresh, 60, 250),
    (("yogurt",), "Yoğurt", Unit.g, StorageType.fridge, FoodForm.fresh, 10, 500),
    (("kasar",), "Kaşar", Unit.g, StorageType.fridge, FoodForm.fresh, 21, 200),
    (("makarna",), "Makarna", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 365, 500),
    (("pirinc",), "Pirinç", Unit.kg, StorageType.pantry, FoodForm.shelf_stable, 365, 1),
    (("yag",), "Yağ", Unit.L, StorageType.pantry, FoodForm.shelf_stable, 365, 1),
    (("tuz",), "Tuz", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 1825, 100),
    (("biber",), "Biber", Unit.adet, StorageType.fridge, FoodForm.fresh, 7, 1),
]

_UNIT_ALIASES = {
    "adet": Unit.adet,
    "ad": Unit.adet,
    "g": Unit.g,
    "gr": Unit.g,
    "gram": Unit.g,
    "kg": Unit.kg,
    "kilo": Unit.kg,
    "ml": Unit.ml,
    "l": Unit.L,
    "lt": Unit.L,
    "litre": Unit.L,
    "yemek_kasigi": Unit.yemek_kasigi,
    "yemek kasigi": Unit.yemek_kasigi,
    "cay_kasigi": Unit.cay_kasigi,
    "cay kasigi": Unit.cay_kasigi,
}


def normalize_name(name: str) -> str:
    text = name.strip().replace("İ", "i").replace("I", "ı").lower().translate(_TR)
    return " ".join(text.split())


def _coerce_unit(value: str | None, fallback: Unit) -> Unit:
    if not value:
        return fallback
    key = normalize_name(value).replace("_", " ")
    return _UNIT_ALIASES.get(key) or _UNIT_ALIASES.get(key.replace(" ", "_")) or fallback


def _unit_from_text(text: str) -> Unit | None:
    if re.search(r"\b(kg|kilo)\b", text):
        return Unit.kg
    if re.search(r"\bml\b", text):
        return Unit.ml
    if re.search(r"\b(lt|litre|l)\b", text):
        return Unit.L
    if re.search(r"\b(gr|gram|g)\b", text):
        return Unit.g
    if re.search(r"\b(adet|ad)\b", text):
        return Unit.adet
    return None


def mock_parse(text: str, source: ParseSource) -> ParseOut:
    items: list[ParsedFoodItem] = []
    rejected: list[RejectedItem] = []
    seen: set[str] = set()
    for part in re.split(r"[\n,;]+|\s+ve\s+", text):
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
        if any(word in key for word in ("donuk", "frozen")):
            form = FoodForm.frozen
            storage = StorageType.freezer
            days = max(days, 90)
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


def _from_llm(payload: dict, text: str, source: ParseSource) -> ParseOut | None:
    raw_items = payload.get("items")
    if not isinstance(raw_items, list):
        return None
    items: list[ParsedFoodItem] = []
    for raw in raw_items:
        if not isinstance(raw, dict) or raw.get("is_food") is False:
            continue
        name = str(raw.get("name") or "").strip()
        if not name:
            continue
        try:
            quantity = float(raw.get("quantity") or 1)
        except (TypeError, ValueError):
            quantity = 1
        if quantity <= 0:
            quantity = 1
        try:
            storage = StorageType(str(raw.get("storage_type") or "fridge"))
        except ValueError:
            storage = StorageType.fridge
        try:
            form = FoodForm(str(raw.get("form") or "fresh"))
        except ValueError:
            form = FoodForm.fresh
        try:
            days = int(raw.get("estimated_shelf_life_days") or 7)
        except (TypeError, ValueError):
            days = 7
        items.append(
            ParsedFoodItem(
                name=name,
                quantity=quantity,
                unit=_coerce_unit(str(raw.get("unit") or ""), Unit.adet),
                storage_type=storage,
                form=form,
                estimated_shelf_life_days=max(days, 0),
            )
        )
    rejected: list[RejectedItem] = []
    for raw in payload.get("rejected_items") or []:
        if isinstance(raw, dict) and raw.get("raw_name"):
            rejected.append(
                RejectedItem(
                    raw_name=str(raw["raw_name"]),
                    reason=str(raw.get("reason") or "Gıda dışı ürün"),
                )
            )
    if not items and not rejected:
        return None
    return ParseOut(source=source, transcript=text.strip(), items=items, rejected_items=rejected)


def parse_items(text: str, source: ParseSource) -> ParseOut:
    payload = complete_json(PARSE_SYSTEM_PROMPT, f"Kaynak: {source.value}\n\n{text}")
    if payload:
        parsed = _from_llm(payload, text, source)
        if parsed:
            return parsed
    return mock_parse(text, source)
