import React, { useState } from 'react';
import { useIngredients } from '../hooks/useIngredients';
import { useNutrientDefs } from '../hooks/useNutrientDefs';
import { Ingredient } from '../types';
import { customEntries } from '../utils/nutrients';
import { ArrowLeft } from 'lucide-react';
import { CustomNutrientRow } from './CustomNutrientsEditor';
import { IngredientFormFields } from './IngredientFormFields';
import { baseUnits, densityFromForm, densityToForm, volumeWeightFromForm, sameDensity } from '../utils/ingredientForm';

interface EditIngredientFormProps {
  ingredient: Ingredient;
  onClose: () => void;
}

// ── Main component ─────────────────────────────────────────────────────────

export const EditIngredientForm: React.FC<EditIngredientFormProps> = ({ ingredient, onClose }) => {
  const { updateIngredient } = useIngredients();
  const { nutrientDefs, isLoading: defsLoading } = useNutrientDefs();
  const [isLoading, setIsLoading] = useState(false);
  const [nutritionMode, setNutritionMode] = useState<'per-unit' | 'per-serving'>('per-unit');
  const [formData, setFormData] = useState({
    name: ingredient.name,
    brand: ingredient.brand || '',
    baseUnit: ingredient.baseUnit,
    servingSize: ingredient.servingSize ?? 0,
    calories: ingredient.perUnit.calories,
    protein_g: ingredient.perUnit.protein_g,
    fat_g: ingredient.perUnit.fat_g,
    carbohydrates_g: ingredient.perUnit.carbohydrates_g,
    sugar_g: ingredient.perUnit.sugar_g,
    fiber_g: ingredient.perUnit.fiber_g,
    labelIngredients: ingredient.labelIngredients || '',
    ...densityToForm(ingredient),
  });
  const [initialDensity] = useState(() => densityToForm(ingredient));
  const [customNutrients, setCustomNutrients] = useState<CustomNutrientRow[]>([]);

  // Seed custom nutrient rows from this ingredient's perUnit the first time
  // nutrient definitions finish loading (so we can resolve label/unit for
  // each key). Adjusting state during render — rather than in an effect —
  // per React's guidance for "state that depends on a prop/data becoming
  // available"; this avoids an extra effect-triggered render pass.
  const [seededForLoading, setSeededForLoading] = useState(defsLoading);
  if (defsLoading !== seededForLoading) {
    setSeededForLoading(defsLoading);
    if (!defsLoading) {
      const initialRows: CustomNutrientRow[] = customEntries(ingredient.perUnit).map(
        ([key, value]) => {
          const def = nutrientDefs.find((d) => d.key === key);
          return { key, label: def?.label ?? key, unit: def?.unit ?? '', value };
        },
      );
      if (initialRows.length > 0) setCustomNutrients(initialRows);
    }
  }

  const handleText = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNum = (name: string, val: number) => {
    setFormData((prev) => ({ ...prev, [name]: val }));
  };

  const handleNutritionModeChange = (newMode: 'per-unit' | 'per-serving') => {
    if (newMode === nutritionMode) return;
    const ss = formData.servingSize;
    if (!ss || ss <= 0) return;
    const factor = newMode === 'per-serving' ? ss : 1 / ss;
    // Strip float noise only; keep small per-unit values like 0.00012.
    const round4 = (n: number) => Number(n.toPrecision(12));
    setFormData((prev) => ({
      ...prev,
      calories: round4(prev.calories * factor),
      protein_g: round4(prev.protein_g * factor),
      fat_g: round4(prev.fat_g * factor),
      carbohydrates_g: round4(prev.carbohydrates_g * factor),
      sugar_g: round4(prev.sugar_g * factor),
      fiber_g: round4(prev.fiber_g * factor),
    }));
    setCustomNutrients((prev) => prev.map((r) => ({ ...r, value: round4(r.value * factor) })));
    setNutritionMode(newMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Please enter an ingredient name');
      return;
    }
    setIsLoading(true);
    const divisor =
      nutritionMode === 'per-serving' && formData.servingSize > 0 ? formData.servingSize : 1;
    try {
      await updateIngredient(ingredient.id, {
        name: formData.name.trim(),
        brand: formData.brand.trim() || null,
        baseUnit: formData.baseUnit as typeof baseUnits[number],
        servingSize: formData.servingSize > 0 ? formData.servingSize : null,
        // Unchanged fields keep the stored values exactly (no rounding drift).
        ...(sameDensity(formData, initialDensity)
          ? {}
          : { gramsPerMl: densityFromForm(formData), volumeWeight: volumeWeightFromForm(formData) }),
        perUnit: {
          calories: formData.calories / divisor,
          protein_g: formData.protein_g / divisor,
          fat_g: formData.fat_g / divisor,
          carbohydrates_g: formData.carbohydrates_g / divisor,
          sugar_g: formData.sugar_g / divisor,
          fiber_g: formData.fiber_g / divisor,
          ...Object.fromEntries(
            customNutrients.map((r) => [r.key, r.value / divisor]),
          ),
        },
        labelIngredients: formData.labelIngredients.trim() || null,
      });
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <button
        onClick={onClose}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Ingredients
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-1">Edit Ingredient</h2>
        <p className="text-sm text-gray-500 mb-6">Modify the nutrition information below</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <IngredientFormFields
              onPatch={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
            formData={formData}
            onText={handleText}
            onNum={handleNum}
            nutritionMode={nutritionMode}
            setNutritionMode={handleNutritionModeChange}
            customNutrients={customNutrients}
            setCustomNutrients={setCustomNutrients}
          />

          {/* Actions */}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Saving…' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-100 text-gray-700 px-4 py-2.5 rounded-lg hover:bg-gray-200 transition font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
