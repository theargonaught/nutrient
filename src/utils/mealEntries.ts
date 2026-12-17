import { Meal, Variable, Ingredient, Nutrition } from '../types';
import { calcIngredientNutrition, sumNutrition } from '../hooks/useMeals';
import { resolveUnit } from './units';

export interface MealEntry {
  variable: Variable;
  ingredient: Ingredient;
  quantity: number;
  unit: string;
  enabled: boolean;
  nutrition: Nutrition;
}

/** Join meal.variables → Variable docs → Ingredient docs. */
export function resolveMealEntries(meal: Meal, variables: Variable[], ingredients: Ingredient[]): MealEntry[] {
  return meal.variables
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((mv) => {
      const variable = variables.find((v) => v.id === mv.variableId);
      const ingredient = variable ? ingredients.find((i) => i.id === variable.ingredientId) : undefined;
      if (!variable || !ingredient) return [];
      const quantity = mv.overrideQuantity ?? variable.defaultQuantity;
      return [
        {
          variable,
          ingredient,
          quantity,
          unit: resolveUnit(ingredient, variable.defaultUnit),
          enabled: mv.overrideEnabled ?? variable.defaultEnabled,
          nutrition: calcIngredientNutrition(ingredient, quantity),
        },
      ];
    });
}

/** Total nutrition of the items included by default. */
export function mealTotal(entries: MealEntry[]): Nutrition {
  return sumNutrition(entries.filter((e) => e.enabled).map((e) => e.nutrition));
}

