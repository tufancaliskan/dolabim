from enum import Enum
from pydantic import BaseModel, Field


class ParseSource(str, Enum):
    receipt = "receipt"
    vision = "vision"
    voice = "voice"
    text = "text"


class StorageType(str, Enum):
    fridge = "fridge"
    freezer = "freezer"
    pantry = "pantry"


class FoodForm(str, Enum):
    fresh = "fresh"
    frozen = "frozen"
    uht = "uht"
    shelf_stable = "shelf_stable"


class ShelfLifeColor(str, Enum):
    red = "red"
    orange = "orange"
    yellow = "yellow"
    green = "green"


class Unit(str, Enum):
    adet = "adet"
    g = "g"
    kg = "kg"
    ml = "ml"
    L = "L"
    yemek_kasigi = "yemek_kasigi"
    cay_kasigi = "cay_kasigi"


class ParseIn(BaseModel):
    text: str = Field(..., min_length=1)
    source: ParseSource = ParseSource.text


class ParsedFoodItem(BaseModel):
    name: str
    quantity: float = Field(gt=0)
    unit: Unit
    storage_type: StorageType
    form: FoodForm
    estimated_shelf_life_days: int = Field(ge=0)
    shelf_life_color: ShelfLifeColor


class RejectedItem(BaseModel):
    raw_name: str
    reason: str


class ParseOut(BaseModel):
    source: ParseSource
    transcript: str
    items: list[ParsedFoodItem]
    rejected_items: list[RejectedItem] = Field(default_factory=list)


class IngredientIn(BaseModel):
    name: str = Field(..., min_length=1)
    quantity: float = Field(gt=0)
    unit: Unit
    notes: str | None = None


class SuggestIn(BaseModel):
    diet: str = "none"
    allergies: list[str] = Field(default_factory=list)
    category: str = "Akşam Yemeği"
    max_minutes: int = Field(default=30, ge=5, le=240)
    urgent_items: list[str] = Field(default_factory=list)
    expiring_soon_items: list[str] = Field(default_factory=list)
    pantry_items: list[str] = Field(default_factory=list)


class AllergenCheckOut(BaseModel):
    is_safe: bool = True
    checked_allergies: list[str] = Field(default_factory=list)
    blocked_terms: list[str] = Field(default_factory=list)


class RecipeDraft(BaseModel):
    title: str
    description: str
    instructions: str
    category: str = "Akşam Yemeği"
    prep_minutes: int = 20
    diet_tags: list[str] = Field(default_factory=list)
    ingredients: list[IngredientIn]
    allergen_check: AllergenCheckOut = Field(default_factory=AllergenCheckOut)
    image_url: str | None = None


class SuggestOut(BaseModel):
    recipes: list[RecipeDraft]


class ReviseIn(BaseModel):
    diet: str = "none"
    allergies: list[str] = Field(default_factory=list)
    recipe: RecipeDraft


class ReviseOut(BaseModel):
    recipe: RecipeDraft
    notes: str
    allergen_check: AllergenCheckOut = Field(default_factory=AllergenCheckOut)


class ChatTurn(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1)


class RecipeChatIn(BaseModel):
    question: str = Field(..., min_length=1)
    recipe: RecipeDraft
    allergies: list[str] = Field(default_factory=list)
    history: list[ChatTurn] = Field(default_factory=list)


class RecipeChatOut(BaseModel):
    answer: str
    allergen_warning: str | None = None


class TextOut(BaseModel):
    text: str
    source: str | None = None