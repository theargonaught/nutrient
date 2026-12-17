import React, { useState } from 'react';
import { Trash2, ChevronDown, ChevronUp, UtensilsCrossed, Apple, Scale } from 'lucide-react';
import { Log } from '../../types';
import { formatLogTime } from '../../hooks/useLog';
import { loggedAmountText } from '../../utils/units';

interface Props {
  log: Log;
  weightUnit: 'lbs' | 'kg';
  onDelete: (log: Log) => void;
  onEdit: (log: Log) => void;
}

const fmt = (n: number) => Math.round(n);

const MacroChip: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <span className={`${color} text-xs`}>
    {label} {fmt(value)}g
  </span>
);

export const LogEntry: React.FC<Props> = ({ log, weightUnit, onDelete, onEdit }) => {
  const open = () => onEdit(log);
  const tapProps = {
    role: 'button',
    tabIndex: 0,
    onClick: open,
    onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && open(),
    title: 'Tap to edit',
  };
  const [expanded, setExpanded] = useState(false);

  // ── Meal entry ─────────────────────────────────────────────────────────────

  if (log.type === 'meal') {
    const n = log.totalNutrition!;
    const items = (log.items ?? []).filter((i) => i.enabled);
    const allItems = log.items ?? [];

    return (
      <div className="bg-white rounded-lg border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-start gap-3 p-4">
          {/* Icon */}
          <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <UtensilsCrossed className="w-4 h-4 text-blue-600" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 cursor-pointer" {...tapProps}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 truncate">{log.mealName}</p>
                <p className="text-xs text-gray-400 mt-0.5">{formatLogTime(log.timestamp)}</p>
              </div>
              <span className="font-bold text-gray-900 text-sm flex-shrink-0">
                {fmt(n.calories)} cal
              </span>
            </div>

            {/* Macros */}
            <div className="flex gap-3 mt-1.5">
              <MacroChip label="P" value={n.protein_g} color="text-blue-600" />
              <MacroChip label="C" value={n.carbohydrates_g} color="text-orange-500" />
              <MacroChip label="F" value={n.fat_g} color="text-green-600" />
            </div>

            {/* Expand toggle */}
            {allItems.length > 0 && (
              <button
                onClick={(ev) => {
                  ev.stopPropagation();
                  setExpanded((e) => !e);
                }}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mt-2 transition"
              >
                {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {expanded ? 'Hide' : `${items.length} ingredient${items.length !== 1 ? 's' : ''}`}
              </button>
            )}

            {/* Expanded ingredient list */}
            {expanded && (
              <ul className="mt-2 space-y-1">
                {allItems.map((item, i) => (
                  <li
                    key={i}
                    className={`text-xs flex justify-between ${item.enabled ? 'text-gray-600' : 'text-gray-300 line-through'}`}
                  >
                    <span>{item.ingredientName}</span>
                    <span>
                      {loggedAmountText(item.amount, item.quantity, item.unit)}
                      <span className="ml-1 text-gray-400">
                        ({fmt(item.nutrition.calories)} cal)
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Delete */}
          <button
            onClick={() => onDelete(log)}
            className="text-gray-300 hover:text-red-400 transition flex-shrink-0 p-1"
            title="Remove entry"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── Ingredient entry ───────────────────────────────────────────────────────

  if (log.type === 'ingredient') {
    const n = log.nutrition!;
    return (
      <div className="bg-white rounded-lg border border-gray-100 shadow-sm">
        <div className="flex items-start gap-3 p-4">
          <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Apple className="w-4 h-4 text-green-600" />
          </div>

          <div className="flex-1 min-w-0 cursor-pointer" {...tapProps}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 truncate">{log.ingredientName}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {loggedAmountText(log.amount, log.quantity, log.unit)} · {formatLogTime(log.timestamp)}
                </p>
              </div>
              <span className="font-bold text-gray-900 text-sm flex-shrink-0">
                {fmt(n.calories)} cal
              </span>
            </div>
            <div className="flex gap-3 mt-1.5">
              <MacroChip label="P" value={n.protein_g} color="text-blue-600" />
              <MacroChip label="C" value={n.carbohydrates_g} color="text-orange-500" />
              <MacroChip label="F" value={n.fat_g} color="text-green-600" />
            </div>
          </div>

          <button
            onClick={() => onDelete(log)}
            className="text-gray-300 hover:text-red-400 transition flex-shrink-0 p-1"
            title="Remove entry"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── Weight entry ───────────────────────────────────────────────────────────

  if (log.type === 'weight') {
    const display =
      weightUnit === 'lbs'
        ? `${log.weight_lbs} lbs`
        : `${log.weight_kg} kg`;
    const secondary =
      weightUnit === 'lbs'
        ? `${log.weight_kg} kg`
        : `${log.weight_lbs} lbs`;

    return (
      <div className="bg-white rounded-lg border border-gray-100 shadow-sm">
        <div className="flex items-center gap-3 p-4">
          <div className="w-9 h-9 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0">
            <Scale className="w-4 h-4 text-purple-600" />
          </div>

          <div className="flex-1 min-w-0 cursor-pointer" {...tapProps}>
            <p className="font-semibold text-gray-900">{display}</p>
            <p className="text-xs text-gray-400">
              {secondary} · {formatLogTime(log.timestamp)}
            </p>
          </div>

          <button
            onClick={() => onDelete(log)}
            className="text-gray-300 hover:text-red-400 transition flex-shrink-0 p-1"
            title="Remove entry"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
