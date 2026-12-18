import { Ingredient, VolumeWeight } from '../types';
import { UNITS, VolumeUnit, describeAmount, formatAmount } from './units';

export const baseUnits = ['g', 'oz', 'ml', 'fl oz', 'cup', 'tsp', 'tbsp', 'piece'] as const;

export interface IngredientFormData {
  name: string;
  brand: string;
  baseUnit: (typeof baseUnits)[number];
  servingSize: number;
  calories: number;
  protein_g: number;
  fat_g: number;
  carbohydrates_g: number;
  sugar_g: number;
  fiber_g: number;
  labelIngredients: string;
  /** Weight ↔ volume as entered: `densityAmount` `densityUnit` weighs `densityGrams` g (0 = unknown). */
  densityAmount: number;
  densityUnit: VolumeUnit;
  densityGrams: number;
}

type DensityFields = Pick<IngredientFormData, 'densityAmount' | 'densityUnit' | 'densityGrams'>;

export const emptyIngredientFormData = (name = ''): IngredientFormData => ({
  name,
  brand: '',
  baseUnit: 'g',
  servingSize: 0,
  calories: 0,
  protein_g: 0,
  fat_g: 0,
  carbohydrates_g: 0,
  sugar_g: 0,
  fiber_g: 0,
  labelIngredients: '',
  densityAmount: 1,
  densityUnit: 'cup',
  densityGrams: 0,
});

/** Form's "3/4 cup weighs 28 g" → grams per ml, or null if not set. */
export function densityFromForm(data: DensityFields): number | null {
  const amount = data.densityAmount > 0 ? data.densityAmount : 1;
  if (!data.densityGrams || data.densityGrams <= 0) return null;
  return Number((data.densityGrams / (amount * UNITS[data.densityUnit].factor)).toPrecision(12));
}

/** The reference as entered, for Ingredient.volumeWeight. */
export function volumeWeightFromForm(data: DensityFields): VolumeWeight | null {
  if (!data.densityGrams || data.densityGrams <= 0) return null;
  return { amount: data.densityAmount > 0 ? data.densityAmount : 1, unit: data.densityUnit, grams: data.densityGrams };
}

/** Stored reference (or, for older ingredients, grams per ml as "1 cup weighs X g") → form fields. */
export function densityToForm(ingredient: Pick<Ingredient, 'gramsPerMl' | 'volumeWeight'>): DensityFields {
  const v = ingredient.volumeWeight;
  if (v && v.grams > 0) return { densityAmount: v.amount, densityUnit: v.unit, densityGrams: v.grams };
  const d = ingredient.gramsPerMl;
  if (!d || d <= 0) return { densityAmount: 1, densityUnit: 'cup', densityGrams: 0 };
  return { densityAmount: 1, densityUnit: 'cup', densityGrams: Number((d * UNITS.cup.factor).toPrecision(6)) };
}

export function sameDensity(a: DensityFields, b: DensityFields): boolean {
  return a.densityAmount === b.densityAmount && a.densityUnit === b.densityUnit && a.densityGrams === b.densityGrams;
}

/** "3/4 cup = 28 g" for lists, or null. Older ingredients without a stored reference show per cup. */
export function volumeWeightText(ingredient: Pick<Ingredient, 'gramsPerMl' | 'volumeWeight'>): string | null {
  const f = densityToForm(ingredient);
  if (!f.densityGrams) return null;
  return `${describeAmount(f.densityAmount, f.densityUnit)} = ${formatAmount(f.densityGrams)} g`;
}
