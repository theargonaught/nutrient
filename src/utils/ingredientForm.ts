import { Ingredient } from '../types';
import { UNITS, VolumeUnit } from './units';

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
  /** Weight ↔ volume conversion as entered: 1 `densityUnit` weighs `densityGrams` g (0 = unknown). */
  densityGrams: number;
  densityUnit: VolumeUnit;
}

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
  densityGrams: 0,
  densityUnit: 'cup',
});

/** Form's "1 cup weighs X g" → grams per ml, or null if not set. */
export function densityFromForm(data: Pick<IngredientFormData, 'densityGrams' | 'densityUnit'>): number | null {
  if (!data.densityGrams || data.densityGrams <= 0) return null;
  return data.densityGrams / UNITS[data.densityUnit].factor;
}

/** Stored grams per ml → the form's "1 cup weighs X g" fields. */
export function densityToForm(
  ingredient: Pick<Ingredient, 'gramsPerMl'>,
): Pick<IngredientFormData, 'densityGrams' | 'densityUnit'> {
  const d = ingredient.gramsPerMl;
  if (!d || d <= 0) return { densityGrams: 0, densityUnit: 'cup' };
  return { densityGrams: Math.round(d * UNITS.cup.factor * 10) / 10, densityUnit: 'cup' };
}
