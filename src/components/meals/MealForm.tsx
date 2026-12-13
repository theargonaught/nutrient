import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  X,
  ChevronRight,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Meal, Variable, Ingredient } from '../../types';
import {
  MealIngredientEntry,
  calcIngredientNutrition,
  sumNutrition,
} from '../../hooks/useMeals';
import { MacroSummary } from './MacroSummary';
import { AddIngredientModal } from '../AddIngredientModal';
import { AmountControl } from '../AmountControl';
import {
  AmountUnit,
  defaultAmount,
  defaultUnit,
  resolveUnit,
  toBase,
} from '../../utils/units';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Props {
  /** If provided the form is in edit mode */
  meal?: Meal;
  /** Required in edit mode to resolve existing entries */
  variables?: Variable[];
  ingredients: Ingredient[];
  onSave: (name: string, entries: MealIngredientEntry[]) => Promise<void>;
  onCancel: () => void;
}

type AddStep =
  | { type: 'idle' }
  | { type: 'search' }
  | { type: 'quantity'; ingredient: Ingredient; quantity: number; unit: AmountUnit };

// Stable incrementing key (client-side only)
let _counter = 0;
const nextId = () => `entry-${++_counter}`;

// ─── Component ─────────────────────────────────────────────────────────────────

export const MealForm: React.FC<Props> = ({
  meal,
  variables,
  ingredients,
  onSave,
  onCancel,
}) => {
  const isEditing = !!meal;

  // ── Seed entries from existing meal (edit mode) ──
  const initialEntries = useMemo<MealIngredientEntry[]>(() => {
    if (!meal || !variables) return [];
    return meal.variables
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .flatMap((mv) => {
        const variable = variables.find((v) => v.id === mv.variableId);
        const ingredient = variable
          ? ingredients.find((i) => i.id === variable.ingredientId)
          : undefined;
        if (!variable || !ingredient) return [];
        return [
          {
            localId: nextId(),
            ingredient,
            quantity: mv.overrideQuantity ?? variable.defaultQuantity,
            unit: resolveUnit(ingredient, variable.defaultUnit),
            enabled: mv.overrideEnabled ?? variable.defaultEnabled,
          },
        ];
      });
  }, []); // only runs once on mount

  const [mealName, setMealName] = useState(meal?.name ?? '');
  const [entries, setEntries] = useState<MealIngredientEntry[]>(initialEntries);
  const [addStep, setAddStep] = useState<AddStep>({ type: 'idle' });
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showAddIngredientModal, setShowAddIngredientModal] = useState(false);

  // ── Derived data ──

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.brand && i.brand.toLowerCase().includes(q)),
    );
  }, [ingredients, searchQuery]);

  const totalNutrition = useMemo(
    () =>
      sumNutrition(
        entries
          .filter((e) => e.enabled)
          .map((e) => calcIngredientNutrition(e.ingredient, e.quantity)),
      ),
    [entries],
  );

  // ── Entry mutations ──

  const removeEntry = (localId: string) =>
    setEntries((prev) => prev.filter((e) => e.localId !== localId));

  const updateAmount = (localId: string, quantity: number, unit: AmountUnit) => {
    setEntries((prev) =>
      prev.map((e) => (e.localId === localId ? { ...e, quantity, unit } : e)),
    );
  };

  const toggleEnabled = (localId: string) =>
    setEntries((prev) =>
      prev.map((e) =>
        e.localId === localId ? { ...e, enabled: !e.enabled } : e,
      ),
    );

  // ── Add-ingredient flow ──

  const handleSelectIngredient = (ingredient: Ingredient) => {
    const unit = defaultUnit(ingredient);
    setAddStep({
      type: 'quantity',
      ingredient,
      unit,
      quantity: toBase(ingredient, defaultAmount(unit), unit),
    });
    setSearchQuery('');
  };

  const handleIngredientCreated = (ingredient: Ingredient) => {
    setShowAddIngredientModal(false);
    handleSelectIngredient(ingredient);
  };

  const handleConfirmQuantity = () => {
    if (addStep.type !== 'quantity') return;
    if (!(addStep.quantity > 0)) {
      toast.error('Enter an amount greater than 0');
      return;
    }
    setEntries((prev) => [
      ...prev,
      {
        localId: nextId(),
        ingredient: addStep.ingredient,
        quantity: addStep.quantity,
        unit: addStep.unit,
        enabled: true,
      },
    ]);
    setAddStep({ type: 'idle' });
  };

  // ── Form submission ──

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) {
      toast.error('Please enter a meal name');
      return;
    }
    if (entries.length === 0) {
      toast.error('Add at least one ingredient');
      return;
    }
    setIsSaving(true);
    try {
      await onSave(mealName.trim(), entries);
    } catch {
      // errors are toasted by the hook
    } finally {
      setIsSaving(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: Ingredient search
  // ════════════════════════════════════════════════════════════════════════════

  if (addStep.type === 'search') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button
          onClick={() => setAddStep({ type: 'idle' })}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to meal
        </button>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Add Ingredient
          </h2>

          {/* Search bar */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            <input
              autoFocus
              type="text"
              placeholder="Search by name or brand…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Results */}
          {ingredients.length === 0 ? (
            <p className="text-gray-500 text-center py-10">
              Your ingredient library is empty.{' '}
              <span className="text-gray-400">
                Add ingredients in the Library tab first.
              </span>
            </p>
          ) : filteredIngredients.length === 0 ? (
            <p className="text-gray-500 text-center py-10">
              No ingredients match "{searchQuery}".
            </p>
          ) : (
            <div className="divide-y divide-gray-100 max-h-[28rem] overflow-y-auto -mx-6 px-6">
              {filteredIngredients.map((ingredient) => (
                <button
                  key={ingredient.id}
                  onClick={() => handleSelectIngredient(ingredient)}
                  className="w-full flex items-center justify-between py-3 hover:bg-gray-50 transition text-left rounded-lg px-2 -mx-2"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-gray-900">
                      {ingredient.name}
                    </span>
                    {ingredient.brand && (
                      <span className="text-sm text-gray-500 ml-2">
                        {ingredient.brand}
                      </span>
                    )}
                    {ingredient.servingSize ? (
                      <span className="text-xs text-blue-400 ml-1">
                        · {ingredient.servingSize} {ingredient.baseUnit}/srv
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 ml-1">
                        ({ingredient.baseUnit})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <span className="text-sm text-gray-500">
                      {ingredient.perUnit.calories} cal/{ingredient.baseUnit}
                    </span>
                    <ChevronRight className="w-4 h-4 text-gray-300" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Can't find it? Create inline */}
          <button
            type="button"
            onClick={() => setShowAddIngredientModal(true)}
            className="w-full flex items-center justify-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium mt-4 pt-4 border-t border-gray-100 transition"
          >
            <Plus className="w-4 h-4" />
            {searchQuery
              ? `Add "${searchQuery}" as a new ingredient`
              : "Can't find it? Add a new ingredient"}
          </button>
        </div>

        {showAddIngredientModal && (
          <AddIngredientModal
            initialName={searchQuery}
            onCreated={handleIngredientCreated}
            onClose={() => setShowAddIngredientModal(false)}
          />
        )}
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: Quantity picker
  // ════════════════════════════════════════════════════════════════════════════

  if (addStep.type === 'quantity') {
    const { ingredient, quantity, unit } = addStep;
    const previewNutrition = calcIngredientNutrition(ingredient, quantity);

    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button
          onClick={() => setAddStep({ type: 'search' })}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to search
        </button>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-bold text-gray-900">{ingredient.name}</h2>
          {ingredient.brand && (
            <p className="text-sm text-gray-500 mt-0.5 mb-4">
              {ingredient.brand}
            </p>
          )}

          <div className="mt-4 mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Usual amount
            </label>
            <AmountControl
              ingredient={ingredient}
              quantity={quantity}
              unit={unit}
              onChange={(q, u) => setAddStep({ ...addStep, quantity: q, unit: u })}
              onEnter={handleConfirmQuantity}
              autoFocus
            />
          </div>

          {/* Live nutrition preview */}
          {quantity > 0 && (
            <div className="mb-6">
              <p className="text-sm text-gray-500 mb-2">Nutrition preview</p>
              <MacroSummary nutrition={previewNutrition} />
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleConfirmQuantity}
              disabled={!(quantity > 0)}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Add to Meal
            </button>
            <button
              onClick={() => setAddStep({ type: 'idle' })}
              className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER: Main form (idle state)
  // ════════════════════════════════════════════════════════════════════════════

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <button
        onClick={onCancel}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Meals
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          {isEditing ? 'Edit Meal Template' : 'Create Meal Template'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ── Meal name ── */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Meal Name *
            </label>
            <input
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="e.g., Morning Oatmeal"
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* ── Ingredient list ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-700">
                Ingredients{' '}
                {entries.length > 0 && (
                  <span className="text-gray-400 font-normal">
                    ({entries.length})
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setAddStep({ type: 'search' })}
                className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium transition"
              >
                <Plus className="w-4 h-4" />
                Add Ingredient
              </button>
            </div>

            {entries.length === 0 ? (
              <div
                onClick={() => setAddStep({ type: 'search' })}
                className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition group"
              >
                <Plus className="w-8 h-8 text-gray-300 group-hover:text-blue-400 mx-auto mb-2 transition" />
                <p className="text-gray-400 text-sm group-hover:text-blue-500 transition">
                  Click to add your first ingredient
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {entries.map((entry) => {
                  const rowNutrition = calcIngredientNutrition(
                    entry.ingredient,
                    entry.quantity,
                  );
                  return (
                    <div
                      key={entry.localId}
                      className={`p-3 rounded-lg border transition ${
                        entry.enabled
                          ? 'border-gray-200 bg-white'
                          : 'border-dashed border-gray-200 bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        {/* Included-by-default checkbox */}
                        <button
                          type="button"
                          onClick={() => toggleEnabled(entry.localId)}
                          className={`w-5 h-5 rounded border-2 flex-shrink-0 flex items-center justify-center transition ${
                            entry.enabled
                              ? 'border-blue-500 bg-blue-500 text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                          title={
                            entry.enabled
                              ? 'Included by default — click to make it an optional add-in'
                              : 'Optional add-in — click to include by default'
                          }
                        >
                          {entry.enabled && <Check className="w-3 h-3" />}
                        </button>

                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 text-sm truncate">
                            {entry.ingredient.name}
                            {!entry.enabled && (
                              <span className="ml-2 text-xs font-normal text-gray-400">
                                optional
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400">
                            {Math.round(rowNutrition.calories)} cal · P{' '}
                            {Math.round(rowNutrition.protein_g)}g · C{' '}
                            {Math.round(rowNutrition.carbohydrates_g)}g · F{' '}
                            {Math.round(rowNutrition.fat_g)}g
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeEntry(entry.localId)}
                          className="text-red-400 hover:text-red-600 transition flex-shrink-0 p-1"
                          title="Remove"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="pl-7">
                        <AmountControl
                          ingredient={entry.ingredient}
                          quantity={entry.quantity}
                          unit={entry.unit as AmountUnit}
                          onChange={(q, u) => updateAmount(entry.localId, q, u)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {entries.length > 0 && (
              <p className="text-xs text-gray-400 mt-2">
                Checked items are included by default. Uncheck add-ins you only
                use sometimes (sugar, decaf vs. regular…) — you'll pick them when
                you log.
              </p>
            )}
          </div>

          {/* ── Live macro total ── */}
          {entries.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Total Nutrition
                {entries.some((e) => !e.enabled) && (
                  <span className="text-gray-400 font-normal ml-1">
                    (enabled only)
                  </span>
                )}
              </h3>
              <MacroSummary nutrition={totalNutrition} size="lg" />
            </div>
          )}

          {/* ── Actions ── */}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isSaving || !mealName.trim() || entries.length === 0}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving
                ? isEditing
                  ? 'Saving…'
                  : 'Creating…'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Meal'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
