import { IngredientFormData, baseUnits } from '../utils/ingredientForm';
import { parseVolumeMeasure, VolumeUnit } from '../utils/units';

const SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const FOOD_URL = 'https://api.nal.usda.gov/fdc/v1/food';

export class UsdaApiError extends Error {}

function getApiKey(): string {
  const key = import.meta.env.VITE_USDA_API_KEY;
  if (!key) {
    throw new UsdaApiError(
      "USDA search isn't configured. Add VITE_USDA_API_KEY to your .env file.",
    );
  }
  return key;
}

export interface UsdaFoodNutrient {
  nutrientId: number;
  nutrientName: string;
  unitName: string;
  value: number;
}

export interface UsdaFood {
  fdcId: number;
  description: string;
  dataType: string;
  brandOwner?: string;
  brandName?: string;
  ingredients?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  /** Branded foods only, e.g. "3/4 cup" or "1 cup (240 mL)". */
  householdServingFullText?: string;
  foodNutrients: UsdaFoodNutrient[];
}

interface UsdaSearchResponse {
  foods?: UsdaFood[];
}

export async function searchUsdaFoods(
  query: string,
  signal?: AbortSignal,
): Promise<UsdaFood[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  if (!navigator.onLine) {
    throw new UsdaApiError("You're offline. USDA search needs a connection; you can still enter nutrition by hand.");
  }

  const params = new URLSearchParams({
    query: trimmed,
    pageSize: '20',
    dataType: 'Branded,Foundation,SR Legacy',
    api_key: getApiKey(),
  });

  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal });

  if (!res.ok) {
    if (res.status === 403) {
      throw new UsdaApiError('USDA API key was rejected. Check VITE_USDA_API_KEY.');
    }
    if (res.status === 429) {
      throw new UsdaApiError('USDA API rate limit reached. Try again in a minute.');
    }
    throw new UsdaApiError(`USDA search failed (${res.status}).`);
  }

  const data = (await res.json()) as UsdaSearchResponse;
  return data.foods ?? [];
}

// ── Mapping a USDA hit → the ingredient form's shape ────────────────────────
// foodNutrients values from the search endpoint are always per 100g/100mL,
// regardless of dataType, so they're divided by 100 to get IngredientFormData's
// per-1-baseUnit values.

function nutrientPer100(food: UsdaFood, matcher: (name: string, unit: string) => boolean): number {
  const hit = food.foodNutrients.find((n) => matcher(n.nutrientName ?? '', n.unitName ?? ''));
  return hit?.value ?? 0;
}

// Per-100g value → per-1-baseUnit value at full precision. toPrecision(12)
// only strips float noise like 0.07000000000000001.
const clean = (n: number) => Number(n.toPrecision(12));
function perUnit(food: UsdaFood, matcher: (name: string, unit: string) => boolean): number {
  return clean(nutrientPer100(food, matcher) / 100);
}

const isEnergy = (name: string, unit: string) =>
  /energy/i.test(name) && unit.toUpperCase() === 'KCAL';
const isProtein = (name: string) => /^protein$/i.test(name);
const isFat = (name: string) => /^total lipid \(fat\)$/i.test(name);
const isCarbs = (name: string) => /^carbohydrate, by difference$/i.test(name);
// USDA phrases this differently across datasets: "Total Sugars" (Branded, SR
// Legacy) vs "Sugars, Total" (Foundation) — match both, but not "Added Sugars".
const isSugar = (name: string) => /sugar/i.test(name) && /total/i.test(name);
const isFiber = (name: string) => /^fiber, total dietary$/i.test(name);

export function mapUsdaFoodToFormData(food: UsdaFood): IngredientFormData {
  const isLiquid = (food.servingSizeUnit ?? '').toLowerCase().startsWith('ml');
  const baseUnit: (typeof baseUnits)[number] = isLiquid ? 'ml' : 'g';

  return {
    name: food.description,
    brand: food.brandOwner || food.brandName || '',
    baseUnit,
    servingSize:
      food.servingSize && food.servingSize > 0 ? clean(food.servingSize) : 0,
    calories: perUnit(food, isEnergy),
    protein_g: perUnit(food, (name) => isProtein(name)),
    fat_g: perUnit(food, (name) => isFat(name)),
    carbohydrates_g: perUnit(food, (name) => isCarbs(name)),
    sugar_g: perUnit(food, (name) => isSugar(name)),
    fiber_g: perUnit(food, (name) => isFiber(name)),
    labelIngredients: food.ingredients || '',
    ...brandedDensity(food),
  };
}

// ── Weight ↔ volume ──────────────────────────────────────────────────────────

type Density = Pick<IngredientFormData, 'densityAmount' | 'densityUnit' | 'densityGrams'>;
const NO_DENSITY: Density = { densityAmount: 1, densityUnit: 'cup', densityGrams: 0 };
/** Which household measure to prefer when USDA lists several. */
const UNIT_PREFERENCE: VolumeUnit[] = ['cup', 'tbsp', 'tsp', 'fl oz', 'ml'];

/** Branded label: a gram serving size + household text like "3/4 cup" gives the density directly. */
function brandedDensity(food: UsdaFood): Density {
  const unit = (food.servingSizeUnit ?? '').toLowerCase();
  if (!food.servingSize || unit !== 'g' || !food.householdServingFullText) return NO_DENSITY;
  const measure = parseVolumeMeasure(food.householdServingFullText);
  if (!measure) return NO_DENSITY;
  return { densityAmount: measure.amount, densityUnit: measure.unit, densityGrams: clean(food.servingSize) };
}

interface UsdaPortion {
  amount?: number;
  gramWeight?: number;
  modifier?: string;
  portionDescription?: string;
  measureUnit?: { name?: string; abbreviation?: string };
}

/**
 * Generic foods (Foundation / SR Legacy) only list household portions on the
 * per-food endpoint, e.g. { amount: 1, modifier: "cup", gramWeight: 244 }.
 * Best-effort: returns no density on any failure.
 */
export async function fetchUsdaDensity(fdcId: number): Promise<Density> {
  try {
    const res = await fetch(`${FOOD_URL}/${fdcId}?api_key=${encodeURIComponent(getApiKey())}`);
    if (!res.ok) return NO_DENSITY;
    const data = (await res.json()) as { foodPortions?: UsdaPortion[] };
    const found: Density[] = [];
    for (const p of data.foodPortions ?? []) {
      if (!p.gramWeight) continue;
      const unitName = p.measureUnit?.name && p.measureUnit.name !== 'undetermined' ? p.measureUnit.name : '';
      const text = [unitName, p.modifier, p.portionDescription].filter(Boolean).join(' ');
      const measure = parseVolumeMeasure(text);
      if (!measure) continue;
      const amount = clean((p.amount && p.amount > 0 ? p.amount : 1) * measure.amount);
      found.push({ densityAmount: amount, densityUnit: measure.unit, densityGrams: clean(p.gramWeight) });
    }
    // Keep USDA's own measure (e.g. "1 tbsp = 16 g"), preferring cups.
    found.sort((a, b) => UNIT_PREFERENCE.indexOf(a.densityUnit) - UNIT_PREFERENCE.indexOf(b.densityUnit));
    if (found[0]) return found[0];
  } catch {
    // ignore — density is optional
  }
  return NO_DENSITY;
}
