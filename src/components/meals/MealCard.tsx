import React, { useState } from 'react';
import { Edit2, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { Meal, Variable, Ingredient } from '../../types';
import { MacroSummary } from './MacroSummary';
import { calcIngredientNutrition, sumNutrition } from '../../hooks/useMeals';
import { describeAmount, fromBase, resolveUnit } from '../../utils/units';

interface Props {
  meal: Meal;
  variables: Variable[];
  ingredients: Ingredient[];
  onEdit: (meal: Meal) => void;
  onDelete: (meal: Meal) => void;
}

export const MealCard: React.FC<Props> = ({
  meal,
  variables,
  ingredients,
  onEdit,
  onDelete,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Join meal.variables → Variable docs → Ingredient docs
  const entries = meal.variables
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((mv) => {
      const variable = variables.find((v) => v.id === mv.variableId);
      const ingredient = variable
        ? ingredients.find((i) => i.id === variable.ingredientId)
        : undefined;
      if (!variable || !ingredient) return [];

      const quantity = mv.overrideQuantity ?? variable.defaultQuantity;
      const enabled = mv.overrideEnabled ?? variable.defaultEnabled;

      return [
        {
          variable,
          ingredient,
          quantity,
          unit: resolveUnit(ingredient, variable.defaultUnit),
          enabled,
          nutrition: calcIngredientNutrition(ingredient, quantity),
        },
      ];
    });

  const totalNutrition = sumNutrition(
    entries.filter((e) => e.enabled).map((e) => e.nutrition),
  );

  return (
    <div className="bg-white rounded-lg shadow hover:shadow-md transition flex flex-col">
      <div className="p-4 flex-1">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 text-lg leading-tight truncate">
              {meal.name}
            </h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {entries.length} ingredient{entries.length !== 1 ? 's' : ''}
            </p>
          </div>

          <div className="flex gap-1 flex-shrink-0">
            <button
              onClick={() => onEdit(meal)}
              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
              title="Edit meal"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(meal)}
              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
              title="Delete meal"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Macro summary */}
        <MacroSummary nutrition={totalNutrition} size="sm" />

        {/* Expand / collapse toggle */}
        {entries.length > 0 && (
          <button
            onClick={() => setExpanded((e) => !e)}
            className="mt-3 flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 transition w-full"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            {expanded ? 'Hide' : 'Show'} ingredients
          </button>
        )}

        {/* Ingredient list */}
        {expanded && (
          <ul className="mt-3 space-y-1.5">
            {entries.map((e, i) => (
              <li
                key={i}
                className={`flex items-center justify-between text-sm px-3 py-2 rounded-lg ${
                  e.enabled ? 'bg-gray-50' : 'bg-gray-50 opacity-50'
                }`}
              >
                <span
                  className={`font-medium truncate mr-2 ${
                    e.enabled ? 'text-gray-800' : 'text-gray-400'
                  }`}
                >
                  {e.variable.name}
                </span>
                <span className="text-gray-500 flex-shrink-0 text-right">
                  {describeAmount(fromBase(e.ingredient, e.quantity, e.unit), e.unit)}
                  <span className="ml-2 text-gray-400">
                    ({Math.round(e.nutrition.calories)} cal)
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
