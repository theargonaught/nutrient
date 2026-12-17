import React, { useState, useMemo } from 'react';
import { ArrowLeft, Plus, Search, X, ChevronRight } from 'lucide-react';
import { Meal, Variable, Ingredient } from '../../types';
import { ResolvedMealItem, nowTimeString, combineDateTime } from '../../hooks/useLog';
import { calcIngredientNutrition, sumNutrition, MealIngredientEntry } from '../../hooks/useMeals';
import { MacroSummary } from '../meals/MacroSummary';
import { MealForm } from '../meals/MealForm';
import { AmountControl } from '../AmountControl';
import { IngredientPicker } from '../IngredientPicker';
import {
  AmountUnit,
  defaultAmount,
  defaultUnit,
  resolveUnit,
  toBase,
} from '../../utils/units';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Props {
  meals: Meal[];
  variables: Variable[];
  ingredients: Ingredient[];
  logDate: Date;
  onConfirm: (meal: Meal, items: ResolvedMealItem[], timestamp: Date) => Promise<void>;
  onCreateMeal: (
    name: string,
    entries: MealIngredientEntry[],
  ) => Promise<{ meal: Meal; variables: Variable[] }>;
  onUpdateMeal: (meal: Meal, name: string, entries: MealIngredientEntry[]) => Promise<void>;
  onCancel: () => void;
  /** Skip the picker and open this meal's adjust step (from a card's Log button). */
  initialMeal?: Meal;
}

type Step =
  | { type: 'select' }
  | { type: 'create' }
  | { type: 'adjust'; meal: Meal; items: AdjustItem[] };

interface AdjustItem extends ResolvedMealItem {
  localId: string;
  /** Only for items added while logging: also save them to the card as an add-in. */
  saveToCard?: boolean;
}

let _counter = 0;
const nextId = () => `adj-${++_counter}`;

/** A meal template's rows as adjustable items, using its default amounts. */
function resolveAdjustItems(meal: Meal, variables: Variable[], ingredients: Ingredient[]): AdjustItem[] {
  return meal.variables
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((mv) => {
      const variable = variables.find((v) => v.id === mv.variableId);
      const ingredient = variable ? ingredients.find((i) => i.id === variable.ingredientId) : undefined;
      if (!variable || !ingredient) return [];
      return [
        {
          localId: nextId(),
          variable,
          ingredient,
          quantity: mv.overrideQuantity ?? variable.defaultQuantity,
          unit: resolveUnit(ingredient, variable.defaultUnit),
          enabled: mv.overrideEnabled ?? variable.defaultEnabled,
        },
      ];
    });
}

// ─── Component ─────────────────────────────────────────────────────────────────

export const LogMealFlow: React.FC<Props> = ({
  meals,
  variables,
  ingredients,
  logDate,
  onConfirm,
  onCreateMeal,
  onUpdateMeal,
  onCancel,
  initialMeal,
}) => {
  const [step, setStep] = useState<Step>(() =>
    initialMeal
      ? { type: 'adjust', meal: initialMeal, items: resolveAdjustItems(initialMeal, variables, ingredients) }
      : { type: 'select' },
  );
  const [search, setSearch] = useState('');
  const [timeStr, setTimeStr] = useState(nowTimeString());
  const [isSaving, setIsSaving] = useState(false);
  const [portionPct, setPortionPct] = useState('100');
  const [showPicker, setShowPicker] = useState(false);

  // ── Filtered meal list ──

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return meals;
    return meals.filter((m) => m.name.toLowerCase().includes(q));
  }, [meals, search]);

  const resolveMeal = (meal: Meal): AdjustItem[] => resolveAdjustItems(meal, variables, ingredients);

  const handleSelectMeal = (meal: Meal) => {
    setStep({ type: 'adjust', meal, items: resolveMeal(meal) });
    setSearch('');
  };

  /** After inline-creating a meal template, jump straight to adjusting it using
   *  the freshly-created meal/variables — no need to wait on the real-time
   *  subscriptions to catch up. */
  const handleMealCreated = (
    meal: Meal,
    newVariables: Variable[],
    entries: MealIngredientEntry[],
  ) => {
    const items: AdjustItem[] = entries.map((e, i) => ({
      localId: nextId(),
      variable: newVariables[i],
      ingredient: e.ingredient,
      quantity: e.quantity,
      unit: e.unit,
      enabled: e.enabled,
    }));
    setStep({ type: 'adjust', meal, items });
    setSearch('');
  };

  // ── Adjust-step item mutations ──

  const patchItem = (localId: string, patch: Partial<AdjustItem>) => {
    if (step.type !== 'adjust') return;
    setStep({
      ...step,
      items: step.items.map((i) => (i.localId === localId ? { ...i, ...patch } : i)),
    });
  };

  /** Card items toggle back to the add-in list; on-the-fly items are dropped entirely. */
  const removeItem = (item: AdjustItem) => {
    if (step.type !== 'adjust') return;
    if (item.variable) {
      patchItem(item.localId, { enabled: false });
    } else {
      setStep({ ...step, items: step.items.filter((i) => i.localId !== item.localId) });
    }
  };

  const addExtraIngredient = (ingredient: Ingredient) => {
    if (step.type !== 'adjust') return;
    const unit = defaultUnit(ingredient);
    setStep({
      ...step,
      items: [
        ...step.items,
        {
          localId: nextId(),
          variable: null,
          ingredient,
          unit,
          quantity: toBase(ingredient, defaultAmount(unit), unit),
          enabled: true,
          saveToCard: true,
        },
      ],
    });
    setShowPicker(false);
  };

  const portionMultiplier = Math.max(0, parseFloat(portionPct) || 100) / 100;

  const handleConfirm = async () => {
    if (step.type !== 'adjust') return;
    setIsSaving(true);
    try {
      // New add-ins go onto the card first (as optional, at the amount just
      // used), keeping the card's existing defaults untouched.
      const toSave = step.items.filter((i) => !i.variable && i.saveToCard);
      if (toSave.length > 0) {
        const existing: MealIngredientEntry[] = resolveMeal(step.meal).map((i) => ({
          localId: i.localId,
          ingredient: i.ingredient,
          quantity: i.quantity,
          unit: i.unit,
          enabled: i.enabled,
        }));
        const added: MealIngredientEntry[] = toSave.map((i) => ({
          localId: i.localId,
          ingredient: i.ingredient,
          quantity: i.quantity,
          unit: i.unit,
          enabled: false,
        }));
        await onUpdateMeal(step.meal, step.meal.name, [...existing, ...added]);
      }
      const scaledItems = step.items
        .filter((i) => i.variable || i.enabled)
        .map((i) => ({
          ...i,
          quantity: i.quantity * portionMultiplier,
        }));
      await onConfirm(step.meal, scaledItems, combineDateTime(logDate, timeStr));
    } finally {
      setIsSaving(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: create a new meal template inline
  // ════════════════════════════════════════════════════════════════════════════

  if (step.type === 'create') {
    return (
      <MealForm
        ingredients={ingredients}
        onSave={async (name, entries) => {
          const { meal, variables: newVariables } = await onCreateMeal(name, entries);
          handleMealCreated(meal, newVariables, entries);
        }}
        onCancel={() => setStep({ type: 'select' })}
      />
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: select a meal template
  // ════════════════════════════════════════════════════════════════════════════

  if (step.type === 'select') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6">
        <button
          onClick={onCancel}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Log a Meal</h2>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              autoFocus
              type="text"
              placeholder="Search meal templates…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-9 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Meal list */}
          {meals.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">
              No meal templates yet.
            </p>
          ) : filteredMeals.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">
              No templates match "{search}".
            </p>
          ) : (
            <div className="divide-y divide-gray-100 -mx-6 px-6 max-h-[28rem] overflow-y-auto">
              {filteredMeals.map((meal) => {
                // Quick calorie preview from stored variables
                const items = resolveMeal(meal);
                const totalCal = Math.round(
                  sumNutrition(
                    items
                      .filter((i) => i.enabled)
                      .map((i) =>
                        calcIngredientNutrition(i.ingredient, i.quantity),
                      ),
                  ).calories,
                );

                return (
                  <button
                    key={meal.id}
                    onClick={() => handleSelectMeal(meal)}
                    className="w-full flex items-center justify-between py-3 hover:bg-gray-50 transition text-left rounded-lg px-2 -mx-2"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{meal.name}</p>
                      <p className="text-xs text-gray-400">
                        {meal.variables.length} ingredient
                        {meal.variables.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-3">
                      <span className="text-sm text-gray-500">
                        {totalCal} cal
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-300" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Can't find it? Create inline */}
          <button
            type="button"
            onClick={() => setStep({ type: 'create' })}
            className="w-full flex items-center justify-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium mt-4 pt-4 border-t border-gray-100 transition"
          >
            <Plus className="w-4 h-4" />
            {search
              ? `Create "${search}" as a new meal template`
              : "Can't find it? Create a new meal template"}
          </button>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: adjust quantities + confirm
  // ════════════════════════════════════════════════════════════════════════════

  const { meal, items } = step;
  const included = items.filter((i) => i.enabled);
  const addIns = items.filter((i) => !i.enabled);

  const totalNutrition = sumNutrition(
    items
      .filter((i) => i.enabled)
      .map((i) => calcIngredientNutrition(i.ingredient, i.quantity * portionMultiplier)),
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        onClick={() => setStep({ type: 'select' })}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to meals
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{meal.name}</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            Set the amounts, tap any add-ins you used, then log it.
          </p>
        </div>

        {/* Portion */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Portion (%)
          </label>
          <input
            type="number"
            value={portionPct}
            onChange={(e) => setPortionPct(e.target.value)}
            step="any"
            min="1"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <div className="flex gap-2 mt-2">
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setPortionPct(String(pct))}
                className={`flex-1 py-1 text-xs rounded border transition font-medium ${
                  portionPct === String(pct)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* What's in it */}
        <div className="space-y-2">
          {included.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4 border border-dashed border-gray-200 rounded-lg">
              Nothing selected yet — tap an add-in below.
            </p>
          )}
          {included.map((item) => {
            const rowCal = Math.round(
              calcIngredientNutrition(item.ingredient, item.quantity).calories,
            );
            return (
              <div key={item.localId} className="p-3 rounded-lg border border-gray-200 bg-white">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">
                      {item.ingredient.name}
                    </p>
                    <p className="text-xs text-gray-400">{rowCal} cal</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item)}
                    className="text-gray-300 hover:text-gray-500 p-1 flex-shrink-0"
                    title={item.variable ? 'Not this time' : 'Remove'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <AmountControl
                  ingredient={item.ingredient}
                  quantity={item.quantity}
                  unit={item.unit as AmountUnit}
                  onChange={(quantity, unit) => patchItem(item.localId, { quantity, unit })}
                />
                {!item.variable && (
                  <label className="flex items-center gap-2 mt-2 text-xs text-gray-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!item.saveToCard}
                      onChange={(e) => patchItem(item.localId, { saveToCard: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    Save to “{meal.name}” as an add-in
                  </label>
                )}
              </div>
            );
          })}
        </div>

        {/* Add-ins: card items not in this one */}
        <div>
          {addIns.length > 0 && (
            <>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Add-ins
              </p>
              <div className="flex flex-wrap gap-2 mb-3">
                {addIns.map((item) => (
                  <button
                    key={item.localId}
                    type="button"
                    onClick={() => patchItem(item.localId, { enabled: true })}
                    className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-full border border-gray-300 text-gray-700 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {item.ingredient.name}
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Add another ingredient
          </button>
        </div>

        {showPicker && (
          <IngredientPicker
            ingredients={ingredients}
            excludeIds={items.map((i) => i.ingredient.id)}
            title={`Add to ${meal.name}`}
            onPick={addExtraIngredient}
            onClose={() => setShowPicker(false)}
          />
        )}

        {/* Total */}
        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">Total Nutrition</p>
          <MacroSummary nutrition={totalNutrition} size="md" />
        </div>

        {/* Time picker */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Time
          </label>
          <input
            type="time"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleConfirm}
            disabled={isSaving || included.length === 0}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Logging…' : 'Log Meal'}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition font-medium"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
