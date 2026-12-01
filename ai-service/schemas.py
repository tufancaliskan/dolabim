"""AI servisinin dış gövdeleri. Backend ile aynı alan adlarını kullanır."""

from enum import Enum

from pydantic import BaseModel, Field


class StorageType(str, Enum):
    fridge = "fridge"
    freezer = "freezer"
    pantry = "pantry"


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


class ParsedFoodItem(BaseModel):
    name: str
    quantity: float = Field(gt=0)
    unit: Unit
    storage_type: StorageType
    form: FoodForm
    estimated_shelf_life_days: int = Field(ge=0)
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


class TextOut(BaseModel):
    text: str
    source: str


class IngredientIn(BaseModel):
    name: str
    quantity: float = 1
    unit: str = "adet"


class SuggestIn(BaseModel):
    diet: str = "none"
    urgent_items: list[str] = []
    expiring_soon_items: list[str] = []
    pantry_items: list[str] = []


class RecipeDraft(BaseModel):
    title: str
    description: str
    instructions: str
    diet_tags: list[str]
    ingredients: list[IngredientIn]


class SuggestOut(BaseModel):
    recipes: list[RecipeDraft]


class ReviseIn(BaseModel):
    diet: str
    recipe: RecipeDraft


class ReviseOut(BaseModel):
    title: str
    description: str
    instructions: str
    ingredients: list[IngredientIn]
    notes: str
    source: str
