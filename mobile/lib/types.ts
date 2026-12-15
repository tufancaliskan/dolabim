/** docs/api-contracts.md ile aynı alan adları. */

export type StorageType = "fridge" | "freezer" | "pantry";
export type FreshnessStatus = "fresh" | "expiring_soon" | "urgent";
export type DietFilter = "high_protein" | "low_fat" | "low_carb" | "vegan" | "none";
export type Unit = "adet" | "g" | "kg" | "ml" | "L" | "yemek_kasigi" | "cay_kasigi";
export type FoodForm = "fresh" | "uht" | "frozen" | "shelf_stable";
export type ParseSource = "voice" | "receipt" | "text";

export type User = {
  id: number;
  name: string;
  email: string;
  default_diet: DietFilter;
  remember_me: boolean;
};

export type AuthSession = {
  token: string;
  expires_at: string;
  remember_me: boolean;
  user: User;
};

export type PantryItem = {
  id: number;
  user_id: number;
  name: string;
  quantity: number;
  unit: Unit;
  storage_type: StorageType;
  is_frozen: boolean;
  added_at: string;
  estimated_fresh_until: string;
  freshness_status: FreshnessStatus;
};

export type ParsedFood = {
  name: string;
  quantity: number;
  unit: Unit;
  storage_type: StorageType;
  form: FoodForm;
  estimated_shelf_life_days: number;
  is_food: boolean;
};

export type RejectedItem = {
  raw_name: string;
  reason: string;
};

export type ParseResult = {
  source: ParseSource;
  transcript: string;
  items: ParsedFood[];
  rejected_items: RejectedItem[];
};

export type Ingredient = {
  name: string;
  quantity: number;
  unit: Unit;
};

export type RecipeCard = {
  id: number;
  title: string;
  description: string;
  instructions: string;
  diet_tags: DietFilter[];
  ingredients: Ingredient[];
  score: number;
  uses_urgent: boolean;
  matched_urgent_ingredients: string[];
  matched_expiring_ingredients: string[];
  source: string;
};

export type Suggestions = {
  diet: DietFilter;
  urgent_items: string[];
  expiring_soon_items: string[];
  recipes: RecipeCard[];
};

export type Revision = {
  recipe_id: number;
  diet: DietFilter;
  title: string;
  description: string;
  instructions: string;
  ingredients: Ingredient[];
  notes: string;
  source: string;
};

export type ShoppingItem = {
  id: number;
  user_id: number;
  recipe_id: number | null;
  name: string;
  quantity: number;
  unit: Unit;
  checked: boolean;
};

export type ShoppingCalculation = {
  recipe_id: number;
  added: ShoppingItem[];
  already_in_pantry: { name: string; needed: number; have: number; unit: Unit }[];
};
