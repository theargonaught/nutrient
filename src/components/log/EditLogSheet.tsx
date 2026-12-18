import React, { useMemo, useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { Ingredient, Log, LogItem, Nutrition } from '../../types';
import { calcIngredientNutrition, sumNutrition } from '../../hooks/useMeals';
import { useNutrientDefs } from '../../hooks/useNutrientDefs';
import { AmountControl } from '../AmountControl';
import { DecimalInput } from '../DecimalInput';
import { AmountUnit, fromBase, resolveUnit } from '../../utils/units';
import { BASE_NUTRIENT_KEYS } from '../../utils/nutrients';

export type LogPatch = Partial<Pick<Log, 'items' | 'totalNutrition' | 'quantity' | 'unit' | 'amount' | 'nutrition' | 'weight_lbs' | 'weight_kg'>> & {
  timestamp: Date;
};

interface Props {
  log: Log;
  ingredients: Ingredient[];
  weightUnit: 'lbs' | 'kg';
  onSave: (patch: LogPatch) => void;
  onClose: () => void;
}

const BASE_LABELS: Record<string, string> = {
  calories: 'Calories',
  protein_g: 'Protein (g)',
  fat_g: 'Fat (g)',
  carbohydrates_g: 'Carbs (g)',
  sugar_g: 'Sugar (g)',
  fiber_g: 'Fiber (g)',
};

const pad = (n: number) => String(n).padStart(2, '0');
const clean = (n: number) => Number(n.toPrecision(12));

function scale(n: Nutrition, k: number): Nutrition {
  const out = { ...n };
  for (const key of Object.keys(out)) out[key] = clean((out[key] ?? 0) * k);
  return out;
}

interface EditItem extends LogItem {
  ingredient?: Ingredient;
  /** Quantity when the sheet opened, to scale stored nutrition if the ingredient is gone. */
  originalQuantity: number;
}

/** Tap a log entry → change its amounts, portion, date/time or nutrients. */
export const EditLogSheet: React.FC<Props> = ({ log, ingredients, weightUnit, onSave, onClose }) => {
  const { nutrientDefs } = useNutrientDefs();
  const when = new Date(log.timestamp.seconds * 1000);
  const [dateStr, setDateStr] = useState(`${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`);
  const [timeStr, setTimeStr] = useState(`${pad(when.getHours())}:${pad(when.getMinutes())}`);
  const [portionPct, setPortionPct] = useState(100);

  const findIngredient = (id: string | null | undefined) => (id ? ingredients.find((i) => i.id === id) : undefined);

  // Meal items / single ingredient amount
  const [items, setItems] = useState<EditItem[]>(() =>
    (log.items ?? []).map((it) => {
      const ingredient = findIngredient(it.ingredientId);
      return {
        ...it,
        ingredient,
        unit: ingredient ? resolveUnit(ingredient, it.unit) : it.unit,
        originalQuantity: it.quantity,
      };
    }),
  );
  const singleIngredient = log.type === 'ingredient' ? findIngredient(log.ingredientId) : undefined;
  const [single, setSingle] = useState({
    quantity: log.quantity ?? 0,
    unit: (singleIngredient ? resolveUnit(singleIngredient, log.unit) : log.unit ?? '') as AmountUnit,
  });

  // Weight
  const [weight, setWeight] = useState<number>(
    (weightUnit === 'lbs' ? log.weight_lbs : log.weight_kg) ?? 0,
  );

  const k = portionPct / 100;

  /** Nutrition for one item at its current amount, scaled by the portion. */
  const itemNutrition = (it: EditItem): Nutrition =>
    it.ingredient
      ? calcIngredientNutrition(it.ingredient, it.quantity * k)
      : scale(it.nutrition, it.originalQuantity ? (it.quantity * k) / it.originalQuantity : k);

  const calculated: Nutrition | null = useMemo(() => {
    if (log.type === 'meal') {
      // Imported meals have totals but no ingredient breakdown.
      if (items.length === 0) return log.totalNutrition ? scale(log.totalNutrition, k) : null;
      return sumNutrition(items.filter((i) => i.enabled).map(itemNutrition));
    }
    if (log.type === 'ingredient') {
      if (singleIngredient) return calcIngredientNutrition(singleIngredient, single.quantity * k);
      const orig = log.quantity || 1;
      return scale(log.nutrition ?? (BASE_NUTRIENT_KEYS.reduce((a, key) => ({ ...a, [key]: 0 }), {}) as Nutrition), (single.quantity * k) / orig);
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, single, k, log, singleIngredient]);

  // Manual nutrient edits override the calculated values until reset.
  const [manual, setManual] = useState<Nutrition | null>(null);
  const shown = manual ?? calculated;

  const nutrientKeys = useMemo(() => {
    const keys = new Set<string>(BASE_NUTRIENT_KEYS as string[]);
    Object.keys(calculated ?? {}).forEach((key) => keys.add(key));
    Object.keys(manual ?? {}).forEach((key) => keys.add(key));
    return [...keys];
  }, [calculated, manual]);
  const labelFor = (key: string) => {
    if (BASE_LABELS[key]) return BASE_LABELS[key];
    const def = nutrientDefs.find((d) => d.key === key);
    return def ? `${def.label}${def.unit ? ` (${def.unit})` : ''}` : key;
  };

  const handleSave = () => {
    const [y, mo, d] = dateStr.split('-').map(Number);
    const [h, mi] = timeStr.split(':').map(Number);
    const timestamp = new Date(y, mo - 1, d, h, mi);
    if (isNaN(timestamp.getTime())) return;

    if (log.type === 'meal') {
      const newItems: LogItem[] = items.map((it) => {
        const quantity = clean(it.quantity * k);
        const item: LogItem = {
          variableId: it.variableId,
          ingredientId: it.ingredientId,
          ingredientName: it.ingredientName,
          quantity,
          unit: it.unit,
          enabled: it.enabled,
          nutrition: itemNutrition(it),
        };
        const amount = it.ingredient ? clean(fromBase(it.ingredient, quantity, it.unit)) : it.amount;
        if (amount !== undefined) item.amount = amount;
        return item;
      });
      onSave({ timestamp, items: newItems, totalNutrition: shown! });
    } else if (log.type === 'ingredient') {
      const quantity = clean(single.quantity * k);
      onSave({
        timestamp,
        quantity,
        unit: single.unit,
        amount: singleIngredient ? clean(fromBase(singleIngredient, quantity, single.unit)) : log.amount ?? null,
        nutrition: shown!,
      });
    } else if (log.type === 'weight') {
      const r1 = (n: number) => Math.round(n * 10) / 10;
      onSave({
        timestamp,
        weight_lbs: weightUnit === 'lbs' ? weight : r1(weight * 2.20462),
        weight_kg: weightUnit === 'kg' ? weight : r1(weight / 2.20462),
      });
    } else {
      onSave({ timestamp });
    }
  };

  const title = log.type === 'meal' ? log.mealName : log.type === 'ingredient' ? log.ingredientName : 'Weight';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4" onClick={onClose}>
      <div
        className="bg-white rounded-t-xl sm:rounded-xl shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-gray-900 truncate">Edit {title}</h2>
          <button type="button" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Date & time */}
        <div className="flex gap-3">
          <label className="flex-1 text-sm font-medium text-gray-700">
            Date
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </label>
          <label className="flex-1 text-sm font-medium text-gray-700">
            Time
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </label>
        </div>

        {/* Weight */}
        {log.type === 'weight' && (
          <label className="block text-sm font-medium text-gray-700">
            Weight ({weightUnit})
            <DecimalInput
              value={weight}
              onChange={setWeight}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </label>
        )}

        {/* Amounts */}
        {log.type === 'meal' && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">Amounts</p>
            {items.map((it, idx) => (
              <div key={idx} className={`p-3 rounded-lg border ${it.enabled ? 'border-gray-200' : 'border-dashed border-gray-200 opacity-60'}`}>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-900 mb-2">
                  <input
                    type="checkbox"
                    checked={it.enabled}
                    onChange={(e) =>
                      setItems((prev) => prev.map((p, i) => (i === idx ? { ...p, enabled: e.target.checked } : p)))
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="truncate">{it.ingredientName}</span>
                </label>
                {it.ingredient ? (
                  <AmountControl
                    ingredient={it.ingredient}
                    quantity={it.quantity}
                    unit={it.unit as AmountUnit}
                    onChange={(quantity, unit) =>
                      setItems((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity, unit } : p)))
                    }
                  />
                ) : (
                  <p className="text-xs text-gray-400">
                    This ingredient was deleted, so its amount can't be changed. Use the portion or nutrients below.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
        {log.type === 'ingredient' && (
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Amount</p>
            {singleIngredient ? (
              <AmountControl
                ingredient={singleIngredient}
                quantity={single.quantity}
                unit={single.unit}
                onChange={(quantity, unit) => setSingle({ quantity, unit })}
              />
            ) : (
              <p className="text-xs text-gray-400">
                This ingredient was deleted, so its amount can't be changed. Use the portion or nutrients below.
              </p>
            )}
          </div>
        )}

        {/* Portion */}
        {(log.type === 'meal' || log.type === 'ingredient') && (
          <div>
            <p className="text-sm font-medium text-gray-700 mb-1">
              Portion <span className="font-normal text-gray-400">(scales everything above)</span>
            </p>
            <div className="flex items-center gap-2">
              <DecimalInput
                value={portionPct}
                onChange={(v) => setPortionPct(v)}
                className="w-24 px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-right focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-500">%</span>
              {[50, 75, 100, 150].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPortionPct(p)}
                  className={`px-2 py-1 text-xs rounded border font-medium ${
                    portionPct === p ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nutrients */}
        {shown && (
          <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-gray-900">
                Nutrients {manual ? <span className="font-normal text-amber-600">(edited)</span> : <span className="font-normal text-gray-400">(calculated)</span>}
              </p>
              {manual && (
                <button
                  type="button"
                  onClick={() => setManual(null)}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset to calculated
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {nutrientKeys.map((key) => (
                <label key={key} className="text-xs font-medium text-gray-600">
                  {labelFor(key)}
                  <DecimalInput
                    value={Math.round((shown[key] ?? 0) * 100) / 100}
                    onChange={(v) => setManual({ ...(manual ?? shown), [key]: v })}
                    className="mt-1 w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
          >
            Save changes
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition font-medium"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
