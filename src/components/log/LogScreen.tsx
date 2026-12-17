import React, { useEffect, useState, useMemo } from 'react';
import { Log } from '../../types';
import { useLog } from '../../hooks/useLog';
import { useMeals } from '../../hooks/useMeals';
import { useIngredients } from '../../hooks/useIngredients';
import { useAppStore } from '../../stores/appStore';
import { DayLog } from './DayLog';
import { LogMealFlow } from './LogMealFlow';
import { LogIngredientFlow } from './LogIngredientFlow';
import { LogWeightForm } from './LogWeightForm';
import { EditLogSheet } from './EditLogSheet';

// ─── View state ────────────────────────────────────────────────────────────────

type View =
  | { type: 'day' }
  | { type: 'log-meal'; initialMealId?: string }
  | { type: 'log-ingredient' }
  | { type: 'log-weight' };

// ─── Component ─────────────────────────────────────────────────────────────────

export const LogScreen: React.FC = () => {
  const { weightUnit, pendingLogMealId, setPendingLogMealId } = useAppStore();
  const { logs, isLoading, logsForDate, addMealLog, addIngredientLog, addWeightLog, updateLog, deleteLog, loadedSince, loadFullHistory } =
    useLog();
  const { meals, variables, createMeal, updateMeal, isLoading: mealsLoading } = useMeals();
  const { ingredients, isLoading: ingredientsLoading } = useIngredients();

  const [view, setView] = useState<View>({ type: 'day' });
  const [editingLog, setEditingLog] = useState<Log | null>(null);

  // A meal card's Log button: open that meal once its data has loaded.
  useEffect(() => {
    if (!pendingLogMealId || mealsLoading || ingredientsLoading) return;
    setPendingLogMealId(null);
    if (meals.some((m) => m.id === pendingLogMealId)) {
      setView({ type: 'log-meal', initialMealId: pendingLogMealId }); // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [pendingLogMealId, mealsLoading, ingredientsLoading, meals, setPendingLogMealId]);
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  // Stepping back past the recent window pulls in the full history.
  useEffect(() => {
    if (loadedSince && currentDate < loadedSince) loadFullHistory();
  }, [currentDate, loadedSince, loadFullHistory]);

  // Days navigation
  const prevDay = () => {
    setCurrentDate((d) => {
      const prev = new Date(d);
      prev.setDate(prev.getDate() - 1);
      return prev;
    });
  };

  const nextDay = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setCurrentDate((d) => {
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      return next > today ? d : next;
    });
  };

  const dayLogs = useMemo(
    () => logsForDate(currentDate),
    [logsForDate, currentDate, logs], // re-derive when logs change
  );

  const handleDeleteLog = async (log: Log) => {
    if (confirm('Remove this entry?')) {
      await deleteLog(log.id);
    }
  };

  // ── Loading ──

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading log…</p>
      </div>
    );
  }

  // ── Log meal ──

  if (view.type === 'log-meal') {
    return (
      <LogMealFlow
        meals={meals}
        variables={variables}
        ingredients={ingredients}
        logDate={currentDate}
        onConfirm={async (meal, items, timestamp) => {
          await addMealLog(meal, items, timestamp);
          setView({ type: 'day' });
        }}
        onCreateMeal={createMeal}
        onUpdateMeal={updateMeal}
        onCancel={() => setView({ type: 'day' })}
        initialMeal={view.initialMealId ? meals.find((m) => m.id === view.initialMealId) : undefined}
      />
    );
  }

  // ── Log ingredient ──

  if (view.type === 'log-ingredient') {
    return (
      <LogIngredientFlow
        ingredients={ingredients}
        logDate={currentDate}
        onConfirm={async (ingredient, qty, unit, timestamp) => {
          await addIngredientLog(ingredient, qty, unit, timestamp);
          setView({ type: 'day' });
        }}
        onCancel={() => setView({ type: 'day' })}
      />
    );
  }

  // ── Log weight ──

  if (view.type === 'log-weight') {
    return (
      <LogWeightForm
        defaultUnit={weightUnit}
        logDate={currentDate}
        onConfirm={async (weight, unit, timestamp) => {
          await addWeightLog(weight, unit, timestamp);
          setView({ type: 'day' });
        }}
        onCancel={() => setView({ type: 'day' })}
      />
    );
  }

  // ── Day view ──

  return (
    <>
    <DayLog
      date={currentDate}
      logs={dayLogs}
      weightUnit={weightUnit}
      onPrevDay={prevDay}
      onNextDay={nextDay}
      onDeleteLog={handleDeleteLog}
      onEditLog={setEditingLog}
      onLogMeal={() => setView({ type: 'log-meal' })}
      onLogIngredient={() => setView({ type: 'log-ingredient' })}
      onLogWeight={() => setView({ type: 'log-weight' })}
    />
    {editingLog && (
      <EditLogSheet
        log={editingLog}
        ingredients={ingredients}
        weightUnit={weightUnit}
        onClose={() => setEditingLog(null)}
        onSave={(patch) => {
          updateLog(editingLog.id, patch);
          setEditingLog(null);
        }}
      />
    )}
    </>
  );
};
