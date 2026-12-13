import React, { useState } from 'react';
import { Ingredient } from '../types';
import {
  AmountUnit,
  availableUnits,
  formatAmount,
  fromBase,
  parseAmount,
  sliderRange,
  toBase,
  unitLabel,
} from '../utils/units';

interface Props {
  ingredient: Ingredient;
  /** Quantity in the ingredient's baseUnits. */
  quantity: number;
  /** Unit the amount is shown/entered in. */
  unit: AmountUnit;
  onChange: (quantity: number, unit: AmountUnit) => void;
  autoFocus?: boolean;
  onEnter?: () => void;
}

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));

/**
 * Amount entry for one ingredient: type an exact amount (fractions like
 * "3/4" or "1 1/2" work), pick any unit the ingredient can convert to, or
 * drag the slider. Always reports back in baseUnits so nutrition math stays
 * a single multiply.
 */
export const AmountControl: React.FC<Props> = ({
  ingredient,
  quantity,
  unit,
  onChange,
  autoFocus,
  onEnter,
}) => {
  const amount = fromBase(ingredient, quantity, unit);
  const [text, setText] = useState(() => formatAmount(amount, unit));
  const [synced, setSynced] = useState({ quantity, unit });

  // Resync the text when the amount changes from outside this input (slider,
  // unit switch, parent reset) without clobbering in-progress typing like "1 1/".
  if (synced.quantity !== quantity || synced.unit !== unit) {
    setSynced({ quantity, unit });
    const typed = parseAmount(text);
    if (typed === null || synced.unit !== unit || !close(typed, amount)) {
      setText(formatAmount(amount, unit));
    }
  }

  const units = availableUnits(ingredient);
  if (!units.includes(unit)) units.unshift(unit);
  const { max, step } = sliderRange(unit, amount);

  const commit = (value: number) => onChange(toBase(ingredient, value, unit), unit);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseAmount(e.target.value);
            if (v !== null && v >= 0) commit(v);
          }}
          onBlur={() => setText(formatAmount(amount, unit))}
          onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
          onFocus={(e) => e.target.select()}
          placeholder="0"
          aria-label={`Amount of ${ingredient.name}`}
          className={`w-24 px-3 py-1.5 text-sm border rounded-lg text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
            parseAmount(text) === null && text.trim() !== '' ? 'border-red-300' : 'border-gray-300'
          }`}
        />
        <select
          value={unit}
          onChange={(e) => {
            const next = e.target.value as AmountUnit;
            // Keep the physical amount; just re-express it in the new unit.
            onChange(quantity, next);
          }}
          aria-label={`Unit for ${ingredient.name}`}
          className="px-2 py-1.5 text-sm border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {units.map((u) => (
            <option key={u} value={u}>
              {unitLabel(u, amount)}
            </option>
          ))}
        </select>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={Math.min(amount, max)}
        onChange={(e) => commit(Number(e.target.value))}
        aria-label={`${ingredient.name} amount slider`}
        className="w-full accent-blue-600 cursor-pointer"
      />
    </div>
  );
};
