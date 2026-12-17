import React from 'react';
import { Edit2, Trash2, X, Star, ClipboardPlus, Folder as FolderIcon } from 'lucide-react';
import { Meal } from '../../types';
import { MacroSummary } from './MacroSummary';
import { describeAmount, fromBase } from '../../utils/units';
import { MealEntry, mealTotal } from '../../utils/mealEntries';

// ─── Compact tiles ─────────────────────────────────────────────────────────────

interface TileProps {
  meal: Meal;
  calories: number;
  onOpen: () => void;
  onLog: () => void;
  onToggleFavorite: () => void;
}

export const MealTile: React.FC<TileProps> = ({ meal, calories, onOpen, onLog, onToggleFavorite }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    className="h-full bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex flex-col cursor-pointer hover:border-blue-300 transition"
  >
    <div className="flex items-start gap-1">
      <p className="flex-1 min-w-0 font-semibold text-gray-900 text-sm leading-snug line-clamp-2">{meal.name}</p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite();
        }}
        className="-mt-1 -mr-1 p-1 rounded flex-shrink-0"
        aria-label={meal.favorite ? `Unstar ${meal.name}` : `Star ${meal.name}`}
      >
        <Star className={`w-4 h-4 ${meal.favorite ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
      </button>
    </div>
    <div className="mt-auto pt-2 flex items-end justify-between gap-2">
      <p className="text-sm text-gray-500">
        <span className="font-semibold text-gray-800">{Math.round(calories)}</span> cal
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onLog();
        }}
        className="px-2.5 py-1 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
      >
        Log
      </button>
    </div>
  </div>
);

interface FolderTileProps {
  name: string;
  meals: Meal[];
  onOpen: () => void;
  highlight?: boolean;
}

export const FolderTile: React.FC<FolderTileProps> = ({ name, meals, onOpen, highlight }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    className={`h-full rounded-xl border p-3 flex flex-col cursor-pointer transition ${
      highlight ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-gray-100 hover:border-blue-300'
    }`}
  >
    <div className="flex items-center gap-1.5 min-w-0">
      <FolderIcon className="w-4 h-4 text-gray-500 flex-shrink-0" />
      <p className="font-semibold text-gray-900 text-sm truncate">{name}</p>
    </div>
    <p className="mt-1 text-xs text-gray-500 line-clamp-2">{meals.map((m) => m.name).join(', ')}</p>
    <p className="mt-auto pt-1 text-xs text-gray-400">
      {meals.length} meal{meals.length !== 1 ? 's' : ''}
    </p>
  </div>
);

// ─── Detail sheet (tap a tile) ─────────────────────────────────────────────────

interface DetailProps {
  meal: Meal;
  entries: MealEntry[];
  onClose: () => void;
  onLog: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
}

export const MealDetailSheet: React.FC<DetailProps> = ({
  meal,
  entries,
  onClose,
  onLog,
  onEdit,
  onDelete,
  onToggleFavorite,
}) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4" onClick={onClose}>
    <div
      className="bg-white rounded-t-xl sm:rounded-xl shadow-lg w-full max-w-lg max-h-[85vh] overflow-y-auto p-5 space-y-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-gray-900 leading-tight">{meal.name}</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {entries.length} ingredient{entries.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button type="button" onClick={onToggleFavorite} className="p-2 rounded-lg hover:bg-gray-50" aria-label="Favorite">
            <Star className={`w-5 h-5 ${meal.favorite ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
          </button>
          <button type="button" onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <MacroSummary nutrition={mealTotal(entries)} size="md" />

      <ul className="space-y-1.5">
        {entries.map((e, i) => (
          <li
            key={i}
            className={`flex items-center justify-between text-sm px-3 py-2 rounded-lg bg-gray-50 ${e.enabled ? '' : 'opacity-60'}`}
          >
            <span className={`font-medium truncate mr-2 ${e.enabled ? 'text-gray-800' : 'text-gray-500'}`}>
              {e.variable.name}
              {!e.enabled && <span className="ml-1.5 text-xs font-normal text-gray-400">optional</span>}
            </span>
            <span className="text-gray-500 flex-shrink-0 text-right">
              {describeAmount(fromBase(e.ingredient, e.quantity, e.unit), e.unit)}
              <span className="ml-2 text-gray-400">({Math.round(e.nutrition.calories)} cal)</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onLog}
          className="flex-1 flex items-center justify-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
        >
          <ClipboardPlus className="w-4 h-4" /> Log
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition font-medium"
        >
          <Edit2 className="w-4 h-4" /> Edit
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="px-3 py-2 rounded-lg text-red-500 hover:bg-red-50 transition"
          aria-label="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  </div>
);
