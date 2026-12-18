import React, { useState } from 'react';
import { useIngredients } from '../hooks/useIngredients';
import { Ingredient } from '../types';
import { Plus, Edit2, Trash2, Search, X, Scale } from 'lucide-react';
import { volumeWeightText } from '../utils/ingredientForm';
import { AddIngredientForm } from './AddIngredientForm';
import { EditIngredientForm } from './EditIngredientForm';

export const LibraryScreen: React.FC = () => {
  const { ingredients, isLoading, deleteIngredient } = useIngredients();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [missingOnly, setMissingOnly] = useState(false);

  /** Measured by weight or volume but can't convert between them yet. */
  const needsVolumeWeight = (ing: Ingredient) => ing.baseUnit !== 'piece' && !(ing.gramsPerMl && ing.gramsPerMl > 0);
  const missingCount = ingredients.filter(needsVolumeWeight).length;

  // Filter ingredients by search query (and optionally to those missing a volume weight)
  const filteredIngredients = ingredients.filter((ing) =>
    (!missingOnly || needsVolumeWeight(ing)) &&
    (ing.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ing.brand && ing.brand.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const handleDelete = (ingredient: Ingredient) => deleteIngredient(ingredient);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-gray-600">Loading ingredients...</p>
        </div>
      </div>
    );
  }

  if (selectedIngredient) {
    return (
      <EditIngredientForm
        ingredient={selectedIngredient}
        onClose={() => setSelectedIngredient(null)}
      />
    );
  }

  if (showAddForm) {
    return <AddIngredientForm onClose={() => setShowAddForm(false)} />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Ingredients</h1>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
        >
          <Plus className="w-5 h-5" />
          Add Ingredient
        </button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or brand..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        {missingCount > 0 && (
          <label className="inline-flex items-center gap-2 mt-3 text-sm text-gray-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={missingOnly}
              onChange={(e) => setMissingOnly(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600"
            />
            Only show ingredients without a cup/volume weight ({missingCount})
          </label>
        )}
      </div>

      {/* Ingredients List */}
      {filteredIngredients.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-600 mb-4">
            {searchQuery || missingOnly ? 'No ingredients match.' : 'No ingredients yet. Add one to get started!'}
          </p>
          {!searchQuery && (
            <button
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
            >
              <Plus className="w-5 h-5" />
              Add First Ingredient
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredIngredients.map((ingredient) => (
            <div key={ingredient.id} className="bg-white rounded-lg shadow p-4 hover:shadow-md transition">
              <div className="mb-3">
                <h3 className="font-semibold text-gray-900">{ingredient.name}</h3>
                {ingredient.brand && (
                  <p className="text-sm text-gray-600">{ingredient.brand}</p>
                )}
              </div>

              <div className="bg-gray-50 rounded p-3 mb-4 text-sm">
                <p className="text-gray-700 mb-2">
                  <strong>{ingredient.perUnit.calories}</strong> cal per <strong>{ingredient.baseUnit}</strong>
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                  <div>Protein: {ingredient.perUnit.protein_g}g</div>
                  <div>Fat: {ingredient.perUnit.fat_g}g</div>
                  <div>Carbs: {ingredient.perUnit.carbohydrates_g}g</div>
                  <div>Fiber: {ingredient.perUnit.fiber_g}g</div>
                </div>
                {ingredient.baseUnit !== 'piece' && (
                  <p className={`flex items-center gap-1.5 mt-2 text-xs ${volumeWeightText(ingredient) ? 'text-gray-600' : 'text-amber-700'}`}>
                    <Scale className="w-3.5 h-3.5" />
                    {volumeWeightText(ingredient) ?? 'No cup/volume weight: tap Edit to add one'}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedIngredient(ingredient)}
                  className="flex-1 flex items-center justify-center gap-1 bg-blue-100 text-blue-700 px-3 py-2 rounded hover:bg-blue-200 transition text-sm font-medium"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(ingredient)}
                  className="flex items-center justify-center bg-red-100 text-red-700 px-3 py-2 rounded hover:bg-red-200 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="mt-8 pt-6 border-t border-gray-200">
        <p className="text-sm text-gray-600">
          {filteredIngredients.length} of {ingredients.length} ingredients
        </p>
      </div>
    </div>
  );
};