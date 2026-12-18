import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { DecimalInput } from './DecimalInput';
import { UsdaFoodSearch } from './UsdaFoodSearch';
import { IngredientFormData } from '../utils/ingredientForm';
import { VOLUME_UNITS, VolumeUnit, formatAmount, parseAmount, UNITS } from '../utils/units';

type DensityFields = Pick<IngredientFormData, 'densityAmount' | 'densityUnit' | 'densityGrams'>;

interface Props {
  formData: IngredientFormData;
  onPatch: (patch: Partial<IngredientFormData>) => void;
}

/** "[3/4] [cup] weighs [28] g", with a USDA lookup to fill it in. */
export const VolumeWeightField: React.FC<Props> = ({ formData, onPatch }) => {
  const [amountText, setAmountText] = useState(formatAmount(formData.densityAmount || 1, formData.densityUnit));
  const [lastAmount, setLastAmount] = useState(formData.densityAmount);
  const [lookup, setLookup] = useState(false);

  // Follow outside changes (USDA prefill) without clobbering what's being typed.
  if (formData.densityAmount !== lastAmount) {
    setLastAmount(formData.densityAmount);
    if (parseAmount(amountText) !== formData.densityAmount) {
      setAmountText(formatAmount(formData.densityAmount || 1, formData.densityUnit));
    }
  }

  const setDensity = (d: DensityFields) => {
    onPatch(d);
    setAmountText(formatAmount(d.densityAmount || 1, d.densityUnit));
  };

  const perCup =
    formData.densityGrams > 0 && formData.densityUnit !== 'cup'
      ? (formData.densityGrams / ((formData.densityAmount || 1) * UNITS[formData.densityUnit].factor)) * UNITS.cup.factor
      : null;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="block text-sm font-medium text-gray-700">Weight of a volume (Optional)</label>
        <button
          type="button"
          onClick={() => setLookup(true)}
          className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          <Search className="w-3.5 h-3.5" />
          Find in USDA
        </button>
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <input
          type="text"
          inputMode="decimal"
          aria-label="Volume amount"
          value={amountText}
          onChange={(e) => {
            setAmountText(e.target.value);
            const n = parseAmount(e.target.value);
            if (n !== null && n > 0) {
              setLastAmount(n);
              onPatch({ densityAmount: n });
            }
          }}
          className="w-14 flex-shrink-0 px-2 py-2 border border-gray-300 rounded-lg text-center focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <select
          aria-label="Volume unit"
          value={formData.densityUnit}
          onChange={(e) => onPatch({ densityUnit: e.target.value as VolumeUnit })}
          className="px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
        >
          {VOLUME_UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
        <span aria-hidden>=</span>
        <div className="relative w-24 flex-shrink-0">
          <DecimalInput
            value={formData.densityGrams}
            onChange={(val) => onPatch({ densityGrams: val })}
            placeholder="e.g., 244"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-7"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">g</span>
        </div>
      </div>
      <p className="text-xs text-gray-500 mt-1">
        {perCup !== null
          ? `That's about ${formatAmount(perCup)} g per cup. `
          : ''}
        Lets you log it by weight or by volume (cups, tbsp, tsp, fl oz, ml). Labels often give both, e.g.
        “3/4 cup (28g)”: enter 3/4, cup, 28.
      </p>

      {lookup &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4" onClick={() => setLookup(false)}>
            <div
              className="bg-white w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-gray-600 mb-3">
                Pick a matching USDA food to copy its household measure. Only the volume weight is changed.
              </p>
              <UsdaFoodSearch
                initialQuery={formData.name}
                backLabel="Cancel"
                successMessage={null}
                onBack={() => setLookup(false)}
                onSelect={(data) => {
                  setLookup(false);
                  if (data.densityGrams > 0) {
                    setDensity({ densityAmount: data.densityAmount, densityUnit: data.densityUnit, densityGrams: data.densityGrams });
                    toast.success(`Volume weight set: ${formatAmount(data.densityAmount, data.densityUnit)} ${data.densityUnit} = ${formatAmount(data.densityGrams)} g`);
                  } else {
                    toast.error('USDA has no cup/spoon measure for that food. Try another match.');
                  }
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
