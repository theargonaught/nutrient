import React, { useEffect, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { searchUsdaFoods, mapUsdaFoodToFormData, fetchUsdaDensity, UsdaFood, UsdaApiError } from '../services/usda';
import { IngredientFormData } from '../utils/ingredientForm';

interface Props {
  /** Seeds the search box, e.g. with whatever the user already typed as the ingredient name. */
  initialQuery?: string;
  onSelect: (data: IngredientFormData) => void;
  onBack: () => void;
  /** Text of the back link. */
  backLabel?: string;
  /** Toast after picking; null for none. */
  successMessage?: string | null;
}

export const UsdaFoodSearch: React.FC<Props> = ({
  initialQuery = '',
  onSelect,
  onBack,
  backLabel = 'Back to manual entry',
  successMessage = 'Pre-filled from USDA — review before saving',
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<UsdaFood[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The trimmed query that `results`/`error` currently reflect the outcome of.
  const [lastCompletedQuery, setLastCompletedQuery] = useState<string | null>(null);

  const trimmedQuery = query.trim();
  const isLoading = trimmedQuery !== '' && lastCompletedQuery !== trimmedQuery;

  // Debounced search — fires 400ms after the user stops typing.
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    let aborted = false;
    const timer = setTimeout(() => {
      searchUsdaFoods(trimmed, controller.signal)
        .then((foods) => {
          setResults(foods);
          setError(null);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') {
            aborted = true;
            return;
          }
          setError(err instanceof UsdaApiError ? err.message : 'USDA search failed. Try again.');
          setResults([]);
        })
        .finally(() => {
          if (!aborted) setLastCompletedQuery(trimmed);
        });
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const [picking, setPicking] = useState<number | null>(null);

  const handlePick = async (food: UsdaFood) => {
    if (picking !== null) return;
    let data = mapUsdaFoodToFormData(food);
    if (!data.densityGrams) {
      setPicking(food.fdcId);
      data = { ...data, ...(await fetchUsdaDensity(food.fdcId)) };
      setPicking(null);
    }
    onSelect(data);
    if (successMessage) toast.success(successMessage);
  };

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        {backLabel}
      </button>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          autoFocus
          type="text"
          placeholder="Search USDA FoodData Central…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-9 pr-9 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {trimmedQuery !== '' && isLoading && (
        <p className="text-gray-400 text-sm text-center py-8">Searching…</p>
      )}

      {trimmedQuery !== '' && !isLoading && error && (
        <p className="text-red-500 text-sm text-center py-8">{error}</p>
      )}

      {trimmedQuery !== '' && !isLoading && !error && results.length === 0 && (
        <p className="text-gray-400 text-sm text-center py-8">No foods match "{query}".</p>
      )}

      {trimmedQuery !== '' && !isLoading && !error && results.length > 0 && (
        <div className="divide-y divide-gray-100 max-h-[24rem] overflow-y-auto -mx-2 px-2">
          {results.map((food) => (
            <button
              key={food.fdcId}
              type="button"
              onClick={() => handlePick(food)}
              className="w-full flex items-center justify-between py-3 hover:bg-gray-50 transition text-left rounded-lg px-2 -mx-2"
            >
              <div className="min-w-0">
                <p className="font-medium text-gray-900 text-sm truncate">{food.description}</p>
                <p className="text-xs text-gray-400 truncate">
                  {[food.brandOwner || food.brandName, food.dataType].filter(Boolean).join(' · ')}
                </p>
              </div>
              {picking === food.fdcId && (
                <div className="w-4 h-4 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin flex-shrink-0 ml-2" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
