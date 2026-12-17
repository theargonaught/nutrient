import React, { useState } from 'react';
import { Plus, UtensilsCrossed } from 'lucide-react';
import { Meal } from '../../types';
import { useMeals } from '../../hooks/useMeals';
import { useIngredients } from '../../hooks/useIngredients';
import { MealCard } from './MealCard';
import { MealForm } from './MealForm';

// ─── View state machine ────────────────────────────────────────────────────────

type View =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; meal: Meal };

// ─── Screen ───────────────────────────────────────────────────────────────────

export const MealsScreen: React.FC = () => {
  const { meals, variables, isLoading, createMeal, updateMeal, deleteMeal } =
    useMeals();
  const { ingredients } = useIngredients();
  const [view, setView] = useState<View>({ type: 'list' });

  // ── Loading ──

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading meals…</p>
      </div>
    );
  }

  // ── Create ──

  if (view.type === 'create') {
    return (
      <MealForm
        ingredients={ingredients}
        onSave={async (name, entries) => {
          await createMeal(name, entries);
          setView({ type: 'list' });
        }}
        onCancel={() => setView({ type: 'list' })}
      />
    );
  }

  // ── Edit ──

  if (view.type === 'edit') {
    return (
      <MealForm
        meal={view.meal}
        variables={variables}
        ingredients={ingredients}
        onSave={async (name, entries) => {
          await updateMeal(view.meal, name, entries);
          setView({ type: 'list' });
        }}
        onCancel={() => setView({ type: 'list' })}
      />
    );
  }

  // ── List ──

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Meal Templates</h1>
          {meals.length > 0 && (
            <p className="text-gray-500 mt-1">
              {meals.length} template{meals.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <button
          onClick={() => setView({ type: 'create' })}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium self-start sm:self-auto"
        >
          <Plus className="w-5 h-5" />
          Create Meal
        </button>
      </div>

      {/* Empty state */}
      {meals.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <UtensilsCrossed className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            No meal templates yet
          </h2>
          <p className="text-gray-500 max-w-sm mx-auto mb-6">
            Build reusable meal templates from your ingredients. Log a
            whole meal in one tap.
          </p>
          {ingredients.length === 0 ? (
            <p className="text-sm text-amber-600 bg-amber-50 rounded-lg px-4 py-3 inline-block">
              Add some in the Ingredients tab first, then come back to create a
              meal.
            </p>
          ) : (
            <button
              onClick={() => setView({ type: 'create' })}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
            >
              <Plus className="w-5 h-5" />
              Create First Meal
            </button>
          )}
        </div>
      ) : (
        /* Meal grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              variables={variables}
              ingredients={ingredients}
              onEdit={(m) => setView({ type: 'edit', meal: m })}
              onDelete={async (m) => {
                if (confirm(`Delete "${m.name}"?`)) {
                  await deleteMeal(m);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
