import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useNutrientDefs } from '../hooks/useNutrientDefs';
import { BASE_NUTRIENT_KEYS, slugifyNutrientName } from '../utils/nutrients';
import { DecimalInput } from './DecimalInput';

export interface CustomNutrientRow {
  key: string;
  label: string;
  unit: string;
  value: number;
}

interface Props {
  rows: CustomNutrientRow[];
  onChange: (rows: CustomNutrientRow[]) => void;
}

/**
 * Lets the user add arbitrary nutrients (Sodium, Potassium, Vitamin D, …)
 * to an ingredient beyond the built-in six. Each nutrient the user names
 * is resolved against (or newly saved to) the shared `nutrientDefs`
 * registry, so the same name always maps to the same key — which is what
 * lets it show up later as a metric option when adding a Dashboard tracker.
 */
export const CustomNutrientsEditor: React.FC<Props> = ({ rows, onChange }) => {
  const { nutrientDefs, resolveNutrientDef } = useNutrientDefs();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [value, setValue] = useState('');

  const matchingDef = nutrientDefs.find(
    (d) => d.label.toLowerCase() === name.trim().toLowerCase(),
  );

  const resetAddForm = () => {
    setIsAdding(false);
    setName('');
    setUnit('');
    setValue('');
  };

  const handleConfirmAdd = async () => {
    const trimmedName = name.trim();
    const trimmedUnit = (matchingDef?.unit ?? unit).trim();
    const numValue = parseFloat(value) || 0;
    if (!trimmedName || !trimmedUnit) return;

    if ((BASE_NUTRIENT_KEYS as string[]).includes(slugifyNutrientName(trimmedName))) {
      alert(
        `"${trimmedName}" conflicts with a built-in nutrient field. Please use a different name.`,
      );
      return;
    }

    const def = await resolveNutrientDef(trimmedName, trimmedUnit);

    const existingIdx = rows.findIndex((r) => r.key === def.key);
    if (existingIdx >= 0) {
      const next = [...rows];
      next[existingIdx] = { ...next[existingIdx], value: numValue };
      onChange(next);
    } else {
      onChange([...rows, { key: def.key, label: def.label, unit: def.unit, value: numValue }]);
    }
    resetAddForm();
  };

  const handleRemove = (key: string) => {
    onChange(rows.filter((r) => r.key !== key));
  };

  const handleValueChange = (key: string, newValue: number) => {
    onChange(rows.map((r) => (r.key === key ? { ...r, value: newValue } : r)));
  };

  return (
    <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900">Custom Nutrients</h3>
        {!isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Nutrient
          </button>
        )}
      </div>

      {rows.length === 0 && !isAdding && (
        <p className="text-sm text-gray-400">
          None yet. Anything you add here becomes available as a tracker on the Dashboard.
        </p>
      )}

      {rows.length > 0 && (
        <div className="space-y-2 mb-3">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center gap-2">
              <span className="text-sm text-gray-700 flex-1 truncate">{row.label}</span>
              <div className="relative w-28">
                <DecimalInput
                  value={row.value}
                  onChange={(val) => handleValueChange(row.key, val)}
                  step="any"
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  {row.unit}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(row.key)}
                className="text-gray-400 hover:text-red-500 p-1 rounded transition-colors"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {isAdding && (
        <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <input
                autoFocus
                type="text"
                list="nutrient-def-names"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (e.g., Sodium)"
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <datalist id="nutrient-def-names">
                {nutrientDefs.map((d) => (
                  <option key={d.id} value={d.label} />
                ))}
              </datalist>
            </div>
            <input
              type="text"
              value={matchingDef ? matchingDef.unit : unit}
              onChange={(e) => setUnit(e.target.value)}
              disabled={!!matchingDef}
              placeholder="Unit (e.g., mg)"
              className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:text-gray-500"
            />
          </div>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleConfirmAdd()}
            placeholder="Value"
            step="any"
            min="0"
            className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleConfirmAdd}
              disabled={!name.trim() || !(matchingDef?.unit ?? unit).trim()}
              className="flex-1 bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={resetAddForm}
              className="flex-1 bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-200 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
