import React, { useState, useMemo } from 'react';
import { ArrowLeft, Plus, Search, X, ChevronRight } from 'lucide-react';
import { Ingredient } from '../../types';
import { nowTimeString, combineDateTime } from '../../hooks/useLog';
import { calcIngredientNutrition } from '../../hooks/useMeals';
import { MacroSummary } from '../meals/MacroSummary';
import { AddIngredientModal } from '../AddIngredientModal';
import { AmountControl } from '../AmountControl';
import { AmountUnit, defaultAmount, defaultUnit, toBase } from '../../utils/units';

interface Props {
  ingredients: Ingredient[];
  logDate: Date;
  onConfirm: (ingredient: Ingredient, quantity: number, unit: string, timestamp: Date) => Promise<void>;
  onCancel: () => void;
}

type Step =
  | { type: 'search' }
  | { type: 'quantity'; ingredient: Ingredient; quantity: number; unit: AmountUnit };

const startQuantity = (ingredient: Ingredient): Step => {
  const unit = defaultUnit(ingredient);
  return {
    type: 'quantity',
    ingredient,
    unit,
    quantity: toBase(ingredient, defaultAmount(unit), unit),
  };
};

export const LogIngredientFlow: React.FC<Props> = ({
  ingredients,
  logDate,
  onConfirm,
  onCancel,
}) => {
  const [step, setStep] = useState<Step>({ type: 'search' });
  const [search, setSearch] = useState('');
  const [timeStr, setTimeStr] = useState(nowTimeString());
  const [isSaving, setIsSaving] = useState(false);
  const [showAddIngredientModal, setShowAddIngredientModal] = useState(false);

  const handleIngredientCreated = (ingredient: Ingredient) => {
    setShowAddIngredientModal(false);
    setStep(startQuantity(ingredient));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.brand && i.brand.toLowerCase().includes(q)),
    );
  }, [ingredients, search]);

  const handleConfirm = async () => {
    if (step.type !== 'quantity') return;
    if (!(step.quantity > 0)) return;
    setIsSaving(true);
    try {
      await onConfirm(step.ingredient, step.quantity, step.unit, combineDateTime(logDate, timeStr));
    } finally {
      setIsSaving(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // Search step
  // ════════════════════════════════════════════════════════════════════════════

  if (step.type === 'search') {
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
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Log an Ingredient
          </h2>

          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              autoFocus
              type="text"
              placeholder="Search by name or brand…"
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

          {ingredients.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">
              No ingredients in your library yet. Add some in the Library tab.
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">
              No ingredients match "{search}".
            </p>
          ) : (
            <div className="divide-y divide-gray-100 -mx-6 px-6 max-h-[28rem] overflow-y-auto">
              {filtered.map((ingredient) => (
                <button
                  key={ingredient.id}
                  onClick={() => {
                    setStep(startQuantity(ingredient));
                  }}
                  className="w-full flex items-center justify-between py-3 hover:bg-gray-50 transition text-left rounded-lg px-2 -mx-2"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 truncate">
                      {ingredient.name}
                    </p>
                    {ingredient.brand && (
                      <p className="text-xs text-gray-400">{ingredient.brand}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                    <span className="text-xs text-gray-500">
                      {ingredient.perUnit.calories} cal/{ingredient.baseUnit}
                      {ingredient.servingSize
                        ? ` · ${ingredient.servingSize} ${ingredient.baseUnit}/srv`
                        : ''}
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
            {search
              ? `Add "${search}" as a new ingredient`
              : "Can't find it? Add a new ingredient"}
          </button>
        </div>

        {showAddIngredientModal && (
          <AddIngredientModal
            initialName={search}
            onCreated={handleIngredientCreated}
            onClose={() => setShowAddIngredientModal(false)}
          />
        )}
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // Quantity + time step
  // ════════════════════════════════════════════════════════════════════════════

  const { ingredient, quantity, unit } = step;
  const previewNutrition = calcIngredientNutrition(ingredient, quantity);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <button
        onClick={() => setStep({ type: 'search' })}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to search
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{ingredient.name}</h2>
          {ingredient.brand && (
            <p className="text-sm text-gray-400 mt-0.5">{ingredient.brand}</p>
          )}
        </div>

        {/* Amount */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Amount</label>
          <AmountControl
            ingredient={ingredient}
            quantity={quantity}
            unit={unit}
            onChange={(q, u) => setStep({ ...step, quantity: q, unit: u })}
            onEnter={handleConfirm}
            autoFocus
          />
        </div>

        {/* Nutrition preview */}
        {quantity > 0 && (
          <div>
            <p className="text-sm text-gray-500 mb-2">Nutrition preview</p>
            <MacroSummary nutrition={previewNutrition} />
          </div>
        )}

        {/* Time */}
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
            disabled={isSaving || !(quantity > 0)}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Logging…' : 'Log Ingredient'}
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
