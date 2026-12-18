export interface Timestamp {
  seconds: number;
  nanoseconds: number;
}

export interface Nutrition {
  calories: number;
  protein_g: number;
  fat_g: number;
  carbohydrates_g: number;
  sugar_g: number;
  fiber_g: number;
  [key: string]: number;
}

export interface VolumeWeight {
  amount: number;
  unit: 'cup' | 'tbsp' | 'tsp' | 'fl oz' | 'ml';
  grams: number;
}

export interface Ingredient {
  id: string;
  name: string;
  brand: string | null;
  baseUnit: 'fl oz' | 'g' | 'oz' | 'ml' | 'cup' | 'tsp' | 'tbsp' | 'piece';
  /** How many baseUnits = 1 serving. null / undefined = not set. */
  servingSize?: number | null;
  /**
   * Density (grams per ml). Lets the ingredient be measured by weight when
   * its baseUnit is a volume and vice versa. null / undefined = unknown.
   */
  gramsPerMl?: number | null;
  /**
   * The weight-of-a-volume reference as entered, e.g. 3/4 cup = 28 g, kept so
   * the form shows it back the same way. gramsPerMl is derived from it.
   */
  volumeWeight?: VolumeWeight | null;
  perUnit: Nutrition;
  labelIngredients: string | null;
  imageUrl: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  source: 'manual' | 'usda';
}

export interface Variable {
  id: string;
  name: string;
  ingredientId: string;
  /** Quantity in the ingredient's baseUnits (what nutrition scales by). */
  defaultQuantity: number;
  /** Unit the amount is displayed/entered in (any unit convertible for the ingredient). */
  defaultUnit: string;
  defaultEnabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MealVariable {
  variableId: string;
  overrideQuantity: number | null;
  overrideEnabled: boolean | null;
  sortOrder: number;
}

export interface Meal {
  id: string;
  name: string;
  variables: MealVariable[];
  /** Starred on the Meals screen; favorites sort to the top. */
  favorite?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** One tile on the Meals screen: a meal template or a folder of them. */
export type MealLayoutItem =
  | { kind: 'meal'; id: string }
  | { kind: 'folder'; id: string; name: string; mealIds: string[] };

export interface LogItem {
  /** null when the ingredient was added while logging rather than coming from the meal card. */
  variableId: string | null;
  ingredientId: string;
  ingredientName: string;
  /** Quantity in the ingredient's baseUnits. */
  quantity: number;
  /** Unit the user measured in. */
  unit: string;
  /** Amount in `unit`. Missing on older logs, where unit === baseUnit and amount === quantity. */
  amount?: number;
  enabled: boolean;
  nutrition: Nutrition;
}

export type LogType = 'meal' | 'ingredient' | 'weight' | 'exercise' | 'habit';

export interface Log {
  id: string;
  type: LogType;
  timestamp: Timestamp;

  // meal
  mealId?: string | null;
  mealName?: string;
  items?: LogItem[];
  totalNutrition?: Nutrition;

  // ingredient
  ingredientId?: string | null;
  ingredientName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  amount?: number | null;
  nutrition?: Nutrition | null;

  // weight
  weight_lbs?: number | null;
  weight_kg?: number | null;

  notes?: string | null;
  createdAt: Timestamp;
}

/**
 * A user-defined nutrient (beyond the built-in calories/protein/fat/carbs/
 * sugar/fiber). `key` is the slug used inside Nutrition objects; `label`
 * and `unit` are how it's displayed in ingredient forms and the tracker
 * metric picker.
 */
export interface NutrientDef {
  id: string;
  key: string;
  label: string;
  unit: string;
  createdAt: Timestamp;
}

export interface Tracker {
  id: string;
  label: string;
  metric: string;
  logType: LogType | 'all';
  aggregation: 'sum' | 'latest';
  goal: number | null;
  unit: string;
  color: string;
  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// UI State
export interface SelectedVariable extends MealVariable {
  variable: Variable;
  ingredient: Ingredient;
}

export interface AppError {
  message: string;
  code?: string;
  timestamp: Date;
}
