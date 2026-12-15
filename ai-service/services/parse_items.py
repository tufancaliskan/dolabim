"""Ham fiş, dolap fotoğrafı veya ses metnini gıda JSON'una çevirir."""

import re

from prompts import PARSE_SYSTEM_PROMPT
from schemas import FoodForm, ParseOut, ParseSource, ParsedFoodItem, RejectedItem, StorageType, Unit
from services.llm import complete_json
from services.shelf_life_rules import get_shelf_life_color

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

# Tablodaki +4 °C buzdolabı süreleri ve buzluk (-18 °C) karşılıkları (gün cinsinden)
# Format: (anahtarlar, ad, birim, varsayılan_saklama, varsayılan_form, buzdolabı_gün, buzluk_gün, varsayılan_miktar)
_FOODS: list[tuple[tuple[str, ...], str, Unit, StorageType, FoodForm, int, int, float]] = [
    (("kiyma",), "Kıyma", Unit.g, StorageType.fridge, FoodForm.fresh, 2, 120, 400),
    (("kusbasi", "parca et", "dana et", "kuzu et", "kirmizi et"), "Kuşbaşı Et", Unit.g, StorageType.fridge, FoodForm.fresh, 5, 270, 500),
    (("tavuk", "hindi"), "Tavuk Göğsü", Unit.g, StorageType.fridge, FoodForm.fresh, 2, 300, 500),
    (("balik", "somon", "hamsi", "levrek", "cipura"), "Balık", Unit.g, StorageType.fridge, FoodForm.fresh, 2, 120, 400),
    (("sosis",), "Sosis", Unit.g, StorageType.fridge, FoodForm.fresh, 5, 60, 500),
    (("sucuk",), "Sucuk", Unit.g, StorageType.fridge, FoodForm.fresh, 14, 90, 250),
    (("salam", "jambon"), "Salam", Unit.g, StorageType.fridge, FoodForm.fresh, 7, 60, 200),
    (("sut",), "Süt", Unit.L, StorageType.fridge, FoodForm.fresh, 3, 0, 1),
    (("kaymak",), "Kaymak", Unit.g, StorageType.fridge, FoodForm.fresh, 5, 0, 200),
    (("labne",), "Labne Peyniri", Unit.g, StorageType.fridge, FoodForm.fresh, 21, 0, 300),
    (("beyaz peynir", "peynir"), "Beyaz Peynir", Unit.g, StorageType.fridge, FoodForm.fresh, 14, 0, 250),
    (("kasar", "kasar peyniri"), "Kaşar Peyniri", Unit.g, StorageType.fridge, FoodForm.fresh, 28, 180, 200),
    (("tereyagi",), "Tereyağı", Unit.g, StorageType.fridge, FoodForm.fresh, 30, 180, 250),
    (("yogurt", "mey.yog", "meyveli yogurt"), "Yoğurt", Unit.g, StorageType.fridge, FoodForm.fresh, 14, 0, 500),
    (("ispanak", "maydanoz", "roka", "dereotu", "yesillik", "marul"), "Ispanak / Yeşillik", Unit.g, StorageType.fridge, FoodForm.fresh, 5, 365, 250),
    (("karnabahar", "brokoli"), "Karnabahar", Unit.adet, StorageType.fridge, FoodForm.fresh, 7, 240, 1),
    (("domates",), "Domates", Unit.kg, StorageType.fridge, FoodForm.fresh, 7, 0, 1),
    (("salatalik",), "Salatalık", Unit.adet, StorageType.fridge, FoodForm.fresh, 7, 0, 4),
    (("biber",), "Biber", Unit.adet, StorageType.fridge, FoodForm.fresh, 7, 180, 3),
    (("patates",), "Patates", Unit.kg, StorageType.pantry, FoodForm.shelf_stable, 30, 0, 1),
    (("havuc",), "Havuç", Unit.kg, StorageType.fridge, FoodForm.fresh, 21, 240, 1),
    (("sogan",), "Soğan", Unit.adet, StorageType.pantry, FoodForm.shelf_stable, 21, 0, 2),
    (("cilek", "orman meyvesi", "ahududu", "bogurtlen"), "Çilek", Unit.g, StorageType.fridge, FoodForm.fresh, 3, 300, 250),
    (("elma", "armut"), "Elma", Unit.kg, StorageType.fridge, FoodForm.fresh, 28, 300, 1),
    (("portakal", "mandalina", "greyfurt"), "Portakal", Unit.kg, StorageType.fridge, FoodForm.fresh, 21, 0, 1),
    (("muz",), "Muz", Unit.adet, StorageType.pantry, FoodForm.fresh, 5, 90, 4),
    (("limon",), "Limon", Unit.adet, StorageType.fridge, FoodForm.fresh, 21, 0, 4),
    (("yumurta",), "Yumurta", Unit.adet, StorageType.fridge, FoodForm.fresh, 21, 0, 10),
    (("ekmek", "tost ekmegi", "lavas"), "Ekmek", Unit.adet, StorageType.pantry, FoodForm.fresh, 4, 90, 1),
    (("kruvasan", "waffle", "kek", "pogaca"), "Unlu Mamul", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 15, 60, 100),
    (("makarna",), "Makarna", Unit.g, StorageType.pantry, FoodForm.shelf_stable, 365, 0, 500),
    (("pirinc",), "Pirinç", Unit.kg, StorageType.pantry, FoodForm.shelf_stable, 365, 0, 1),
    (("bulgur",), "Bulgur", Unit.kg, StorageType.pantry, FoodForm.shelf_stable, 365, 0, 1),
    (("mercimek", "nohut", "fasulye"), "Bakliyat", Unit.kg, StorageType.pantry, FoodForm.shelf_stable, 365, 0, 1),
    (("zeytinyagi", "aycicek yagi", "sivi yag"), "Zeytinyağı", Unit.L, StorageType.pantry, FoodForm.shelf_stable, 365, 0, 1),
    (("salca",), "Salça", Unit.g, StorageType.fridge, FoodForm.shelf_stable, 30, 0, 400),
    (("tursu",), "Turşu", Unit.adet, StorageType.fridge, FoodForm.shelf_stable, 60, 0, 1),
    (("meyve suyu", "maden suyu", "kizilay", "icecek", "ayran"), "İçecek", Unit.adet, StorageType.fridge, FoodForm.uht, 30, 0, 1),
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


def _matches_needle(key: str, needle: str) -> bool:
    if len(needle) <= 3:
        return bool(re.search(rf"\b{re.escape(needle)}\b", key))
    return needle in key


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


def _resolve_shelf_life(name: str, storage: StorageType, form: FoodForm, llm_days: int) -> int:
    key = normalize_name(name)
    for needles, _, _, _, _, fridge_days, freezer_days, _ in _FOODS:
        if any(_matches_needle(key, needle) for needle in needles):
            if storage == StorageType.freezer or form == FoodForm.frozen:
                return freezer_days if freezer_days > 0 else 90
            return fridge_days
    return max(llm_days, 0)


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
        matched = next((food for food in _FOODS if any(_matches_needle(key, needle) for needle in food[0])), None)
        if matched is None:
            rejected.append(RejectedItem(raw_name=cleaned, reason="Tanınmayan satır"))
            continue
        _, name, default_unit, storage, form, fridge_days, freezer_days, default_qty = matched
        if name in seen:
            continue
        seen.add(name)
        number = re.search(r"(\d+(?:[.,]\d+)?)", key)
        quantity = float(number.group(1).replace(",", ".")) if number else default_qty
        unit = _unit_from_text(key) or default_unit

        if any(word in key for word in ("donuk", "frozen", "buzluk")):
            form = FoodForm.frozen
            storage = StorageType.freezer
            days = freezer_days if freezer_days > 0 else 90
        else:
            days = fridge_days

        items.append(
            ParsedFoodItem(
                name=name,
                quantity=quantity or default_qty,
                unit=unit,
                storage_type=storage,
                form=form,
                estimated_shelf_life_days=days,
                shelf_life_color=get_shelf_life_color(days),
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
            llm_days = int(raw.get("estimated_shelf_life_days") or 7)
        except (TypeError, ValueError):
            llm_days = 7

        final_days = _resolve_shelf_life(name, storage, form, llm_days)
        items.append(
            ParsedFoodItem(
                name=name,
                quantity=quantity,
                unit=_coerce_unit(str(raw.get("unit") or ""), Unit.adet),
                storage_type=storage,
                form=form,
                estimated_shelf_life_days=final_days,
                shelf_life_color=get_shelf_life_color(final_days),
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