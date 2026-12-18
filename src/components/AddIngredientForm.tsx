import React, { useState } from 'react';
import { useIngredients } from '../hooks/useIngredients';
import { ArrowLeft, Search } from 'lucide-react';
import { CustomNutrientRow } from './CustomNutrientsEditor';
import { IngredientFormFields } from './IngredientFormFields';
import { emptyIngredientFormData, densityFromForm, volumeWeightFromForm } from '../utils/ingredientForm';
import { UsdaFoodSearch } from './UsdaFoodSearch';

interface AddIngredientFormProps {
  onClose: () => void;
}

export const AddIngredientForm: React.FC<AddIngredientFormProps> = ({ onClose }) => {
  const { addIngredient } = useIngredients();
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<'manual' | 'search'>('manual');
  const [source, setSource] = useState<'manual' | 'usda'>('manual');
  const [nutritionMode, setNutritionMode] = useState<'per-unit' | 'per-serving'>('per-unit');
  const [formData, setFormData] = useState(emptyIngredientFormData());
  const [customNutrients, setCustomNutrients] = useState<CustomNutrientRow[]>([]);

  const handleText = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNum = (name: string, val: number) => {
    setFormData((prev) => ({ ...prev, [name]: val }));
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
      await addIngredient({
        name: formData.name.trim(),
        brand: formData.brand.trim() || null,
        baseUnit: formData.baseUnit,
        servingSize: formData.servingSize > 0 ? formData.servingSize : null,
        gramsPerMl: densityFromForm(formData),
        volumeWeight: volumeWeightFromForm(formData),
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
        imageUrl: null,
        source,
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
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Add Ingredient</h2>

        {mode === 'search' ? (
          <UsdaFoodSearch
            initialQuery={formData.name}
            onBack={() => setMode('manual')}
            onSelect={(data) => {
              setFormData(data);
              setSource('usda');
              setMode('manual');
            }}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <button
              type="button"
              onClick={() => setMode('search')}
              className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-blue-200 text-blue-600 hover:bg-blue-50 hover:border-blue-300 rounded-lg py-2.5 text-sm font-medium transition"
            >
              <Search className="w-4 h-4" />
              Search USDA FoodData Central
            </button>

            <IngredientFormFields
              onPatch={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
              formData={formData}
              onText={handleText}
              onNum={handleNum}
              nutritionMode={nutritionMode}
              setNutritionMode={setNutritionMode}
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
                {isLoading ? 'Adding…' : 'Add Ingredient'}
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
        )}
      </div>
    </div>
  );
};
