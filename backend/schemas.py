"""HTTP gövdeleri. Alan adları docs/api-contracts.md ile aynıdır."""

from datetime import date, datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class StorageType(str, Enum):
    fridge = "fridge"
    freezer = "freezer"
    pantry = "pantry"


class FreshnessStatus(str, Enum):
    fresh = "fresh"
    expiring_soon = "expiring_soon"
    urgent = "urgent"


class DietFilter(str, Enum):
    high_protein = "high_protein"
    low_fat = "low_fat"
    low_carb = "low_carb"
    vegan = "vegan"
    none = "none"


class Unit(str, Enum):
    adet = "adet"
    g = "g"
    kg = "kg"
    ml = "ml"
    L = "L"
    yemek_kasigi = "yemek_kasigi"
    cay_kasigi = "cay_kasigi"


class FoodForm(str, Enum):
    fresh = "fresh"
    uht = "uht"
    frozen = "frozen"
    shelf_stable = "shelf_stable"


class ParseSource(str, Enum):
    voice = "voice"
    receipt = "receipt"
    text = "text"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    default_diet: DietFilter
    remember_me: bool


class LoginIn(BaseModel):
    email: str
    password: str
    remember_me: bool = False


class RememberIn(BaseModel):
    remember_me: bool


class UserUpdate(BaseModel):
    name: str | None = None
    default_diet: DietFilter | None = None


class AuthOut(BaseModel):
    token: str
    expires_at: datetime
    remember_me: bool
    user: UserOut


class PantryItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    name: str
    quantity: float
    unit: Unit
    storage_type: StorageType
    is_frozen: bool
    added_at: datetime
    estimated_fresh_until: date
    freshness_status: FreshnessStatus


class PantryListOut(BaseModel):
    items: list[PantryItemOut]


class OnboardingOut(BaseModel):
    created: list[PantryItemOut]
    skipped: list[str]


class ParsedFoodItem(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    quantity: float = Field(gt=0)
    unit: Unit
    storage_type: StorageType
    form: FoodForm = FoodForm.fresh
    estimated_shelf_life_days: int = Field(ge=0, default=7)
    is_food: bool = True


class RejectedItem(BaseModel):
    raw_name: str
    reason: str


class ParseIn(BaseModel):
    text: str = Field(min_length=1)
    source: ParseSource = ParseSource.text


class ParseOut(BaseModel):
    source: ParseSource
    transcript: str
    items: list[ParsedFoodItem]
    rejected_items: list[RejectedItem]


class BulkConfirmIn(BaseModel):
    items: list[ParsedFoodItem] = Field(min_length=1)


class BulkConfirmOut(BaseModel):
    created: list[PantryItemOut]


class FreezeOut(BaseModel):
    item: PantryItemOut
    already_frozen: bool


class IngredientOut(BaseModel):
    name: str
    quantity: float
    unit: Unit


class RecipeOut(BaseModel):
    id: int
    title: str
    description: str
    instructions: str
    diet_tags: list[DietFilter]
    ingredients: list[IngredientOut]
    score: float
    uses_urgent: bool
    matched_urgent_ingredients: list[str]
    matched_expiring_ingredients: list[str]
    source: str


class SuggestionsOut(BaseModel):
    diet: DietFilter
    urgent_items: list[str]
    expiring_soon_items: list[str]
    recipes: list[RecipeOut]


class ReviseIn(BaseModel):
    diet: DietFilter


class ReviseOut(BaseModel):
    recipe_id: int
    diet: DietFilter
    title: str
    description: str
    instructions: str
    ingredients: list[IngredientOut]
    notes: str
    source: str


class ShoppingItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    recipe_id: int | None
    name: str
    quantity: float
    unit: Unit
    checked: bool


class ShoppingListOut(BaseModel):
    items: list[ShoppingItemOut]


class CoveredIngredient(BaseModel):
    name: str
    needed: float
    have: float
    unit: Unit


class ShoppingCalculateIn(BaseModel):
    recipe_id: int


class ShoppingCalculateOut(BaseModel):
    recipe_id: int
    added: list[ShoppingItemOut]
    already_in_pantry: list[CoveredIngredient]


class ShoppingCheckIn(BaseModel):
    checked: bool
