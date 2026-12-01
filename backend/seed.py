"""İlk açılışta sözlük, demo kullanıcı, dolap ve tarif kataloğu."""

from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from models import PantryItem, Recipe, RecipeIngredient, ShelfLifeDictionary, User
from services.auth import hash_password
from services.freshness import compute_freshness
from services.names import normalize_name

# (görünen ad, gün, depo, birim)
SHELF_LIFE = [
    ("Domates", 7, "fridge", "adet"),
    ("Tavuk göğsü", 3, "fridge", "g"),
    ("Süt", 5, "fridge", "L"),
    ("Yumurta", 21, "fridge", "adet"),
    ("Yağ", 365, "pantry", "L"),
    ("Tuz", 1825, "pantry", "g"),
    ("Salça", 30, "fridge", "g"),
    ("Un", 180, "pantry", "kg"),
    ("Şeker", 730, "pantry", "kg"),
    ("Pirinç", 365, "pantry", "kg"),
    ("Makarna", 365, "pantry", "g"),
    ("Soğan", 30, "pantry", "adet"),
    ("Sarımsak", 30, "pantry", "adet"),
    ("Karabiber", 730, "pantry", "g"),
    ("Pul biber", 365, "pantry", "g"),
    ("Biber", 7, "fridge", "adet"),
    ("Peynir", 14, "fridge", "g"),
    ("Kaşar", 21, "fridge", "g"),
    ("Yoğurt", 10, "fridge", "g"),
    ("Tereyağı", 60, "fridge", "g"),
    ("Ekmek", 3, "pantry", "adet"),
    ("Kıyma", 2, "fridge", "g"),
    ("Kırmızı mercimek", 365, "pantry", "g"),
    ("Salatalık", 7, "fridge", "adet"),
    ("Patates", 30, "pantry", "kg"),
]

# Temel mutfak sepeti. Dolapta aynı ad varsa atlanır.
ONBOARDING_BASKET = [
    ("Tuz", 500, "g", "pantry"),
    ("Yağ", 1, "L", "pantry"),
    ("Salça", 700, "g", "fridge"),
    ("Yumurta", 10, "adet", "fridge"),
    ("Un", 1, "kg", "pantry"),
    ("Şeker", 1, "kg", "pantry"),
    ("Pirinç", 1, "kg", "pantry"),
    ("Makarna", 500, "g", "pantry"),
    ("Soğan", 5, "adet", "pantry"),
    ("Sarımsak", 2, "adet", "pantry"),
    ("Karabiber", 50, "g", "pantry"),
    ("Pul biber", 50, "g", "pantry"),
]

DEMO_EMAIL = "demo@akilli.mutfak"
DEMO_PASSWORD = "demo123"


def _shelf(db: Session) -> None:
    if db.query(ShelfLifeDictionary).count():
        return
    for name, days, storage, unit in SHELF_LIFE:
        db.add(
            ShelfLifeDictionary(
                name=name,
                normalized_name=normalize_name(name),
                shelf_life_days=days,
                default_storage_type=storage,
                default_unit=unit,
            )
        )


def _user(db: Session) -> User:
    user = db.query(User).filter(User.email == DEMO_EMAIL).one_or_none()
    if user:
        return user
    user = User(
        name="Demo Kullanıcı",
        email=DEMO_EMAIL,
        password_hash=hash_password(DEMO_PASSWORD),
        default_diet="none",
    )
    db.add(user)
    db.flush()
    return user


def _pantry_row(user_id: int, name: str, quantity: float, unit: str, storage: str, fresh_on: date, added: datetime) -> PantryItem:
    return PantryItem(
        user_id=user_id,
        name=name,
        normalized_name=normalize_name(name),
        quantity=quantity,
        unit=unit,
        storage_type=storage,
        is_frozen=False,
        added_at=added,
        estimated_fresh_until=fresh_on,
        freshness_status=compute_freshness(fresh_on).value,
    )


def _demo_pantry(db: Session, user: User) -> None:
    if db.query(PantryItem).filter(PantryItem.user_id == user.id).count():
        return
    today = date.today()
    now = datetime.utcnow()
    rows = [
        # Kırmızı: bugün bitiyor. Sözlükteki tavuk ömrü 3 gün.
        _pantry_row(user.id, "Tavuk göğsü", 400, "g", "fridge", today, now - timedelta(days=3)),
        # Sarı: 1 gün kalmış. Süt ömrü 5 gün.
        _pantry_row(user.id, "Süt", 1, "L", "fridge", today + timedelta(days=1), now - timedelta(days=4)),
        _pantry_row(user.id, "Domates", 2, "adet", "fridge", today + timedelta(days=6), now - timedelta(days=1)),
        _pantry_row(user.id, "Yumurta", 10, "adet", "fridge", today + timedelta(days=20), now - timedelta(days=1)),
        _pantry_row(user.id, "Soğan", 5, "adet", "pantry", today + timedelta(days=30), now),
        _pantry_row(user.id, "Yağ", 1, "L", "pantry", today + timedelta(days=365), now),
        _pantry_row(user.id, "Salça", 700, "g", "fridge", today + timedelta(days=30), now),
        _pantry_row(user.id, "Tuz", 500, "g", "pantry", today + timedelta(days=1825), now),
    ]
    db.add_all(rows)


def _recipe(title: str, description: str, instructions: str, tags: list[str], ingredients: list[tuple]) -> Recipe:
    recipe = Recipe(
        title=title,
        description=description,
        instructions=instructions,
        diet_tags=tags,
        source="catalog",
    )
    for index, (name, quantity, unit) in enumerate(ingredients):
        recipe.ingredients.append(
            RecipeIngredient(name=name, quantity=quantity, unit=unit, position=index)
        )
    return recipe


def _recipes(db: Session) -> None:
    if db.query(Recipe).count():
        return
    db.add_all(
        [
            _recipe(
                "Tavuk sote",
                "Acil tavuk göğsünü aynı akşam bitiren tavada yemek.",
                "Soğanı yağda çevirin. Tavuğu soteleyin, salçayı ekleyip 10 dakika pişirin.",
                ["high_protein", "low_carb"],
                [("Tavuk göğsü", 500, "g"), ("Soğan", 1, "adet"), ("Salça", 30, "g"), ("Yağ", 20, "ml"), ("Tuz", 2, "g")],
            ),
            _recipe(
                "Menemen",
                "Yumurta ve domatesle kısa bir öğün.",
                "Biber ve soğanı yağda söndürün. Domatesi ekleyin, yumurtaları kırıp karıştırın.",
                ["low_carb", "high_protein"],
                [("Yumurta", 3, "adet"), ("Domates", 2, "adet"), ("Biber", 2, "adet"), ("Soğan", 1, "adet"), ("Yağ", 15, "ml"), ("Tuz", 2, "g")],
            ),
            _recipe(
                "Mercimek çorbası",
                "Kilerdeki mercimekle doyurucu vegan çorba.",
                "Soğanı yağda pembeleştirin. Mercimek, salça ve suyu ekleyip yumuşayana kadar kaynatın.",
                ["vegan", "high_protein"],
                [("Kırmızı mercimek", 200, "g"), ("Soğan", 1, "adet"), ("Salça", 20, "g"), ("Yağ", 15, "ml"), ("Tuz", 3, "g")],
            ),
            _recipe(
                "Kaşarlı omlet",
                "Yüksek proteinli, hızlı kahvaltı.",
                "Yumurtaları çırpın. Tavada tereyağıyla pişirirken kaşarı içine kapatın.",
                ["high_protein", "low_carb"],
                [("Yumurta", 3, "adet"), ("Kaşar", 40, "g"), ("Tereyağı", 10, "g"), ("Tuz", 1, "g")],
            ),
            _recipe(
                "Domatesli makarna",
                "Kiler malzemesiyle tek tencere.",
                "Makarnayı haşlayın. Salça ve yağı tavada açıp makarnayla karıştırın.",
                ["vegan"],
                [("Makarna", 200, "g"), ("Salça", 30, "g"), ("Yağ", 15, "ml"), ("Tuz", 2, "g")],
            ),
            _recipe(
                "Yoğurtlu salatalık",
                "Az yağlı, soğuk yan tabak.",
                "Salatalığı doğrayın. Sarımsaklı yoğurt ve tuzla karıştırın.",
                ["low_fat", "high_protein"],
                [("Yoğurt", 200, "g"), ("Salatalık", 1, "adet"), ("Sarımsak", 1, "adet"), ("Tuz", 1, "g")],
            ),
        ]
    )


def seed(db: Session) -> None:
    _shelf(db)
    user = _user(db)
    _demo_pantry(db, user)
    _recipes(db)
