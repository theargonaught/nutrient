import React from 'react';
import { X } from 'lucide-react';
import { CustomNutrientsEditor, CustomNutrientRow } from './CustomNutrientsEditor';
import { baseUnits, IngredientFormData } from '../utils/ingredientForm';
import { DecimalInput } from './DecimalInput';
import { VOLUME_UNITS } from '../utils/units';

// ── Reusable number field with inline × clear button ───────────────────────

interface NumFieldProps {
  label: string;
  name: string;
  value: number;
  onChange: (name: string, val: number) => void;
  required?: boolean;
}

export const NumField: React.FC<NumFieldProps> = ({ label, name, value, onChange, required }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    <div className="relative">
      <DecimalInput
        value={value}
        onChange={(val) => onChange(name, val)}
        required={required}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-8"
      />
      {value > 0 && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => onChange(name, 0)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  </div>
);

// ── Shared fields ────────────────────────────────────────────────────────

interface Props {
  formData: IngredientFormData;
  onText: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  onNum: (name: string, val: number) => void;
  nutritionMode: 'per-unit' | 'per-serving';
  setNutritionMode: (mode: 'per-unit' | 'per-serving') => void;
  customNutrients: CustomNutrientRow[];
  setCustomNutrients: (rows: CustomNutrientRow[]) => void;
  /** Skip the label-ingredients textarea for tighter modal layouts. */
  hideLabelIngredients?: boolean;
}

export const IngredientFormFields: React.FC<Props> = ({
  formData,
  onText,
  onNum,
  nutritionMode,
  setNutritionMode,
  customNutrients,
  setCustomNutrients,
  hideLabelIngredients,
}) => (
  <>
    {/* Name & Brand */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Ingredient Name *
        </label>
        <input
          type="text"
          name="name"
          value={formData.name}
          onChange={onText}
          placeholder="e.g., Whole Milk"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Brand (Optional)
        </label>
        <input
          type="text"
          name="brand"
          value={formData.brand}
          onChange={onText}
          placeholder="e.g., Organic Valley"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
    </div>

    {/* Base Unit + Serving Size */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Base Unit *
        </label>
        <select
          name="baseUnit"
          value={formData.baseUnit}
          onChange={onText}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
        >
          {baseUnits.map((unit) => (
            <option key={unit} value={unit}>{unit}</option>
          ))}
        </select>
        <p className="text-xs text-gray-500 mt-1">
          Nutrition values are per 1&nbsp;{formData.baseUnit}
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Serving Size (Optional)
        </label>
        <div className="relative">
          <DecimalInput
            value={formData.servingSize}
            onChange={(val) => onNum('servingSize', val)}
            placeholder="e.g., 240"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-14"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 pointer-events-none">
            {formData.baseUnit}
          </span>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {formData.servingSize > 0
            ? `1 serving = ${formData.servingSize} ${formData.baseUnit}`
            : 'Enables "servings" entry in meals & log'}
        </p>
      </div>
    </div>

    {/* Weight ↔ volume */}
    {formData.baseUnit !== 'piece' && (
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Weight of a volume (Optional)
        </label>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>1</span>
          <select
            name="densityUnit"
            value={formData.densityUnit}
            onChange={onText}
            className="px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            {VOLUME_UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
          <span>weighs</span>
          <div className="relative w-28">
            <DecimalInput
              value={formData.densityGrams}
              onChange={(val) => onNum('densityGrams', val)}
              placeholder="e.g., 244"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-7"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">g</span>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          Lets you log it by weight or by volume, e.g. 300&nbsp;g of milk or 3/4&nbsp;cup of cereal.
          Labels often give both (“3/4 cup (28g)”).
        </p>
      </div>
    )}

    {/* Nutrition Facts */}
    <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">
          {nutritionMode === 'per-serving' && formData.servingSize > 0
            ? `Nutrition per serving (${formData.servingSize} ${formData.baseUnit})`
            : `Nutrition per 1 ${formData.baseUnit}`}
        </h3>
        {formData.servingSize > 0 && (
          <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setNutritionMode('per-unit')}
              className={`px-2.5 py-1 font-medium transition ${
                nutritionMode === 'per-unit'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              per {formData.baseUnit}
            </button>
            <button
              type="button"
              onClick={() => setNutritionMode('per-serving')}
              className={`px-2.5 py-1 font-medium transition ${
                nutritionMode === 'per-serving'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              per serving
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <NumField label="Calories *"   name="calories"        value={formData.calories}        onChange={onNum} required />
        <NumField label="Protein (g)"  name="protein_g"       value={formData.protein_g}       onChange={onNum} />
        <NumField label="Fat (g)"      name="fat_g"           value={formData.fat_g}           onChange={onNum} />
        <NumField label="Carbs (g)"    name="carbohydrates_g" value={formData.carbohydrates_g} onChange={onNum} />
        <NumField label="Sugar (g)"    name="sugar_g"         value={formData.sugar_g}         onChange={onNum} />
        <NumField label="Fiber (g)"    name="fiber_g"         value={formData.fiber_g}         onChange={onNum} />
      </div>
    </div>

    {/* Custom Nutrients */}
    <CustomNutrientsEditor rows={customNutrients} onChange={setCustomNutrients} />

    {/* Label Ingredients */}
    {!hideLabelIngredients && (
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Label Ingredients (Optional)
        </label>
        <textarea
          name="labelIngredients"
          value={formData.labelIngredients}
          onChange={onText}
          placeholder="Paste the ingredients list from the label for reference…"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
    )}
  </>
);
