import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, X } from 'lucide-react';
import { Ingredient } from '../types';
import { AddIngredientModal } from './AddIngredientModal';

interface Props {
  ingredients: Ingredient[];
  /** Ingredient ids to hide (already on the card). */
  excludeIds?: string[];
  title?: string;
  onPick: (ingredient: Ingredient) => void;
  onClose: () => void;
}

/** Overlay to pick an ingredient from the library, or create one on the spot. */
export const IngredientPicker: React.FC<Props> = ({
  ingredients,
  excludeIds = [],
  title = 'Add Ingredient',
  onPick,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter(
      (i) =>
        !excludeIds.includes(i.id) &&
        (!q || i.name.toLowerCase().includes(q) || (i.brand ?? '').toLowerCase().includes(q)),
    );
  }, [ingredients, excludeIds, search]);

  if (showCreate) {
    return (
      <AddIngredientModal
        initialName={search}
        onCreated={(ing) => {
          setShowCreate(false);
          onPick(ing);
        }}
        onClose={() => setShowCreate(false)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4">
      <div className="bg-white rounded-t-xl sm:rounded-xl shadow-lg w-full max-w-lg max-h-[85vh] flex flex-col p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            autoFocus
            type="text"
            placeholder="Search by name or brand…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 -mx-5 px-5">
          {filtered.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">
              {search ? `No ingredients match "${search}".` : 'No more ingredients in your library.'}
            </p>
          ) : (
            filtered.map((ing) => (
              <button
                key={ing.id}
                type="button"
                onClick={() => onPick(ing)}
                className="w-full flex items-center justify-between py-2.5 hover:bg-gray-50 transition text-left rounded-lg px-2 -mx-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm text-gray-900 truncate">{ing.name}</p>
                  {ing.brand && <p className="text-xs text-gray-400 truncate">{ing.brand}</p>}
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
              </button>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="flex items-center justify-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium mt-3 pt-3 border-t border-gray-100 transition"
        >
          <Plus className="w-4 h-4" />
          {search ? `Add "${search}" as a new ingredient` : 'Add a new ingredient'}
        </button>
      </div>
    </div>
  );
};
