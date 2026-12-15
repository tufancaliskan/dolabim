"""Alerjen türev genişletme ve kural tabanlı tarif doğrulama."""

import re

from schemas import AllergenCheckOut, RecipeDraft

_TR = str.maketrans("ışğüöçİŞĞÜÖÇ", "isguocisguoc")

ALLERGEN_DERIVATIVES: dict[str, list[str]] = {
    "sut": [
        "sut", "laktoz", "yogurt", "ayran", "kefir",
        "peynir", "kasar", "beyaz peynir", "tereyagi", "krema", "kaymak", "lor",
    ],
    "laktoz": [
        "sut", "laktoz", "yogurt", "ayran", "kefir",
        "peynir", "kasar", "beyaz peynir", "tereyagi", "krema", "kaymak", "lor",
    ],
    "gluten": [
        "gluten", "un", "bugday", "ekmek", "makarna", "eriste",
        "sehriye", "bulgur", "irmik", "galeta unu", "yulaf", "arpa", "cavdar",
    ],
    "yumurta": ["yumurta", "mayonez"],
    "fistik": ["fistik", "yer fistigi", "fistik ezmesi"],
    "kuruyemis": [
        "fistik", "ceviz", "badem", "findik", "kaju", "antep fistigi", "yer fistigi",
    ],
    "deniz urunleri": ["balik", "karides", "midye", "kalamar", "somon", "ton baligi", "hamsi"],
    "soya": ["soya", "soya sosu", "tofu"],
}


def normalize_tr(text: str) -> str:
    cleaned = text.strip().lower().translate(_TR)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return " ".join(cleaned.split())


def contains_term(haystack: str, needle: str) -> bool:
    norm_h = f" {normalize_tr(haystack)} "
    norm_n = normalize_tr(needle)
    return bool(norm_n) and (norm_n in norm_h)


def expand_allergies(allergies: list[str]) -> list[str]:
    terms: list[str] = []
    for raw in allergies:
        clean = raw.strip()
        if not clean:
            continue
        terms.append(clean)
        key = normalize_tr(clean)
        if key in ALLERGEN_DERIVATIVES:
            terms.extend(ALLERGEN_DERIVATIVES[key])
        else:
            for group_key, derivatives in ALLERGEN_DERIVATIVES.items():
                if group_key in key or key in group_key:
                    terms.extend(derivatives)

    seen: set[str] = set()
    result: list[str] = []
    for term in terms:
        norm_t = normalize_tr(term)
        if norm_t and norm_t not in seen:
            seen.add(norm_t)
            result.append(term)
    return result


def filter_safe_items(items: list[str], allergies: list[str]) -> list[str]:
    forbidden = expand_allergies(allergies)
    if not forbidden:
        return items
    return [item for item in items if not any(contains_term(item, term) for term in forbidden)]


def verify_recipe_allergens(recipe: RecipeDraft, allergies: list[str]) -> AllergenCheckOut:
    forbidden = expand_allergies(allergies)
    if not forbidden:
        return AllergenCheckOut(is_safe=True, checked_allergies=[], blocked_terms=[])

    blobs = [
        recipe.title,
        recipe.description,
        recipe.instructions,
        *(ing.name for ing in recipe.ingredients),
    ]
    blocked = [
        term for term in forbidden if any(contains_term(blob, term) for blob in blobs)
    ]
    return AllergenCheckOut(
        is_safe=len(blocked) == 0,
        checked_allergies=allergies,
        blocked_terms=blocked,
    )
def has_term(haystack: str | None, needle: str | None) -> bool:
    if not haystack or not needle:
        return False
    return contains_term(haystack, needle)