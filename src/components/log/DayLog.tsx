import React from 'react';
import { ChevronLeft, ChevronRight, UtensilsCrossed, Apple, Scale, ClipboardList } from 'lucide-react';
import { Log } from '../../types';
import { dailyNutritionTotal, isSameDay } from '../../hooks/useLog';
import { MacroSummary } from '../meals/MacroSummary';
import { LogEntry } from './LogEntry';

interface Props {
  date: Date;
  logs: Log[];
  weightUnit: 'lbs' | 'kg';
  onPrevDay: () => void;
  onNextDay: () => void;
  onDeleteLog: (log: Log) => void;
  onEditLog: (log: Log) => void;
  onLogMeal: () => void;
  onLogIngredient: () => void;
  onLogWeight: () => void;
}

// ─── Date label helpers ────────────────────────────────────────────────────────

function dateLabel(date: Date): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function isToday(date: Date): boolean {
  return isSameDay(date, new Date());
}

// ─── Component ─────────────────────────────────────────────────────────────────

export const DayLog: React.FC<Props> = ({
  date,
  logs,
  weightUnit,
  onPrevDay,
  onNextDay,
  onDeleteLog,
  onEditLog,
  onLogMeal,
  onLogIngredient,
  onLogWeight,
}) => {
  const totalNutrition = dailyNutritionTotal(logs);
  const hasNutrition = logs.some(
    (l) => l.type === 'meal' || l.type === 'ingredient',
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-32">
      {/* ── Date navigation ── */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onPrevDay}
          className="p-2 rounded-lg hover:bg-gray-100 transition text-gray-500 hover:text-gray-700"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900">{dateLabel(date)}</h2>
          {!isToday(date) && (
            <p className="text-xs text-gray-400 mt-0.5">
              {date.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          )}
        </div>

        <button
          onClick={onNextDay}
          disabled={isToday(date)}
          className="p-2 rounded-lg hover:bg-gray-100 transition text-gray-500 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* ── Daily nutrition summary ── */}
      {hasNutrition ? (
        <div className="mb-6">
          <MacroSummary nutrition={totalNutrition} size="lg" />
        </div>
      ) : (
        <div className="mb-6 bg-gray-50 rounded-lg p-4 text-center text-gray-400 text-sm">
          No nutrition logged {isToday(date) ? 'today' : 'this day'} yet
        </div>
      )}

      {/* ── Log entries ── */}
      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <ClipboardList className="w-12 h-12 text-gray-200 mb-3" />
          <p className="text-gray-400">
            {isToday(date)
              ? 'Nothing logged yet — use the buttons below to start.'
              : 'Nothing was logged this day.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <LogEntry
              key={log.id}
              log={log}
              weightUnit={weightUnit}
              onDelete={onDeleteLog}
              onEdit={onEditLog}
            />
          ))}
        </div>
      )}

      {/* ── Fixed bottom action bar ── */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-lg z-30">
        <div className="max-w-2xl mx-auto px-4 py-3 grid grid-cols-3 gap-2">
          <QuickAddButton
            icon={<UtensilsCrossed className="w-4 h-4" />}
            label="Meal"
            color="bg-blue-50 text-blue-700 hover:bg-blue-100"
            onClick={onLogMeal}
          />
          <QuickAddButton
            icon={<Apple className="w-4 h-4" />}
            label="Ingredient"
            color="bg-green-50 text-green-700 hover:bg-green-100"
            onClick={onLogIngredient}
          />
          <QuickAddButton
            icon={<Scale className="w-4 h-4" />}
            label="Weight"
            color="bg-purple-50 text-purple-700 hover:bg-purple-100"
            onClick={onLogWeight}
          />
        </div>
      </div>
    </div>
  );
};

// ─── QuickAddButton ────────────────────────────────────────────────────────────

const QuickAddButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  color: string;
  onClick: () => void;
}> = ({ icon, label, color, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition ${color}`}
  >
    {icon}
    + {label}
  </button>
);
