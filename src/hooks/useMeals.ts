import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  query,
  onSnapshot,
  writeBatch,
  updateDoc,
  Timestamp as FsTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { syncWrite } from '../utils/firestoreWrite';
import { removeWithUndo } from '../utils/undoDelete';
import { Meal, Variable, MealVariable, Ingredient, Nutrition } from '../types';
import { zeroNutrition } from '../utils/nutrients';
import toast from 'react-hot-toast';

// ─── Public types ──────────────────────────────────────────────────────────────

/** One ingredient row as the user edits it in the form */
export interface MealIngredientEntry {
  /** Stable client-side key for React lists */
  localId: string;
  ingredient: Ingredient;
  /** Multiplier against ingredient.perUnit (i.e. number of baseUnits) */
  quantity: number;
  /** Unit the amount is shown/entered in (see utils/units) */
  unit: string;
  /** Whether this row counts toward the total */
  enabled: boolean;
}

// ─── Pure helpers (exported so components can use them without re-importing) ──

export function calcIngredientNutrition(
  ingredient: Ingredient,
  quantity: number,
): Nutrition {
  // Full precision (float noise stripped) so tiny amounts of micronutrients
  // don't round to 0; display code rounds for presentation.
  const round2 = (n: number) => Number(n.toPrecision(12));
  const result = zeroNutrition();
  // Iterate every key present on the ingredient (base + any custom
  // nutrients) so custom values scale with quantity just like the rest.
  for (const [key, perUnitValue] of Object.entries(ingredient.perUnit)) {
    result[key] = round2((perUnitValue as number) * quantity);
  }
  return result;
}

export function sumNutrition(items: Nutrition[]): Nutrition {
  const result = zeroNutrition();
  for (const item of items) {
    for (const [key, value] of Object.entries(item)) {
      result[key] = (result[key] ?? 0) + (value as number);
    }
  }
  return result;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useMeals = () => {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [variables, setVariables] = useState<Variable[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Real-time subscriptions to both collections
  useEffect(() => {
    let mealsReady = false;
    let varsReady = false;
    const done = () => {
      if (mealsReady && varsReady) setIsLoading(false);
    };

    const unsubMeals = onSnapshot(query(collection(db, 'meals')), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Meal[];
      list.sort((a, b) => a.name.localeCompare(b.name));
      setMeals(list);
      mealsReady = true;
      done();
    });

    const unsubVars = onSnapshot(query(collection(db, 'variables')), (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Variable[];
      setVariables(list);
      varsReady = true;
      done();
    });

    return () => {
      unsubMeals();
      unsubVars();
    };
  }, []);

  /**
   * Create a new meal template.
   * Atomically writes all Variable docs and the Meal doc in one batch.
   * Returns the resulting Meal and its Variables built from client-generated
   * doc IDs, so callers can use them immediately without waiting on the
   * real-time subscriptions above to catch up.
   */
  const createMeal = useCallback(
    async (
      name: string,
      entries: MealIngredientEntry[],
    ): Promise<{ meal: Meal; variables: Variable[] }> => {
      const batch = writeBatch(db);
      const now = FsTimestamp.now();
      const trimmedName = name.trim();

      const newVariables: Variable[] = [];
      const mealVariables: MealVariable[] = entries.map((e, i) => {
        const varRef = doc(collection(db, 'variables'));
        const variableData = {
          name: e.ingredient.name,
          ingredientId: e.ingredient.id,
          defaultQuantity: e.quantity,
          defaultUnit: e.unit,
          defaultEnabled: e.enabled,
          createdAt: now,
          updatedAt: now,
        };
        batch.set(varRef, variableData);
        newVariables.push({ id: varRef.id, ...variableData });
        return {
          variableId: varRef.id,
          overrideQuantity: null,
          overrideEnabled: null,
          sortOrder: i,
        };
      });

      const mealRef = doc(collection(db, 'meals'));
      batch.set(mealRef, {
        name: trimmedName,
        variables: mealVariables,
        createdAt: now,
        updatedAt: now,
      });

      syncWrite(batch.commit(), `"${trimmedName}"`);
      toast.success(`"${trimmedName}" created!`);

      return {
        meal: { id: mealRef.id, name: trimmedName, variables: mealVariables, createdAt: now, updatedAt: now },
        variables: newVariables,
      };
    },
    [],
  );

  /**
   * Update an existing meal template.
   * Deletes all old Variable docs and replaces them, then updates the Meal.
   */
  const updateMeal = useCallback(
    async (
      meal: Meal,
      name: string,
      entries: MealIngredientEntry[],
    ): Promise<void> => {
      const batch = writeBatch(db);
      const now = FsTimestamp.now();

      // Remove old variables
      for (const mv of meal.variables) {
        batch.delete(doc(db, 'variables', mv.variableId));
      }

      // Write new variables
      const mealVariables: MealVariable[] = entries.map((e, i) => {
        const varRef = doc(collection(db, 'variables'));
        batch.set(varRef, {
          name: e.ingredient.name,
          ingredientId: e.ingredient.id,
          defaultQuantity: e.quantity,
          defaultUnit: e.unit,
          defaultEnabled: e.enabled,
          createdAt: now,
          updatedAt: now,
        });
        return {
          variableId: varRef.id,
          overrideQuantity: null,
          overrideEnabled: null,
          sortOrder: i,
        };
      });

      batch.update(doc(db, 'meals', meal.id), {
        name: name.trim(),
        variables: mealVariables,
        updatedAt: now,
      });

      syncWrite(batch.commit(), `"${name.trim()}" update`);
      toast.success(`"${name.trim()}" updated!`);
    },
    [],
  );

  /**
   * Delete a meal template and all its Variable docs.
   */
  /**
   * Deletes the meal and its variables right away; a 5-second toast offers
   * Undo, which restores both (same ids, so its spot in the layout returns).
   */
  const deleteMeal = useCallback(
    (meal: Meal): void => {
      const ids = new Set(meal.variables.map((mv) => mv.variableId));
      const vars = variables.filter((v) => ids.has(v.id));
      removeWithUndo(
        [
          { collection: 'meals', item: meal },
          ...vars.map((v) => ({ collection: 'variables', item: v })),
        ],
        `"${meal.name}"`,
      );
    },
    [variables],
  );

  const toggleFavorite = useCallback((meal: Meal) => {
    syncWrite(
      updateDoc(doc(db, 'meals', meal.id), { favorite: !meal.favorite }),
      `Starring "${meal.name}"`,
    );
  }, []);

  return { meals, variables, isLoading, createMeal, updateMeal, deleteMeal, toggleFavorite };
};
