import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  setDoc,
  updateDoc,
  doc,
  query,
  orderBy,
  where,
  getDocs,
  getDocsFromCache,
  onSnapshot,
  Timestamp as FsTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from '../utils/firestoreWrite';
import { removeWithUndo } from '../utils/undoDelete';
import { Log, Meal, Variable, Ingredient, LogItem, Nutrition } from '../types';
import { calcIngredientNutrition, sumNutrition } from './useMeals';
import { fromBase } from '../utils/units';
import toast from 'react-hot-toast';
import { useAppStore } from '../stores/appStore';

// ─── Recent window ─────────────────────────────────────────────────────────────
// Startup only subscribes to the last RECENT_DAYS of logs; screens that need
// older data call loadFullHistory() (shared via the app store, so every
// useLog() instance switches together). Works offline: date-filtered queries
// are answered from the persistent cache.

export const RECENT_DAYS = 30;
export const RECENT_SINCE: Date = (() => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - RECENT_DAYS);
  return d;
})();

const toLogs = (docs: { id: string; data: () => unknown }[]) =>
  docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as Log[];

/** Every log ever, for export. Uses the server when reachable, else the offline cache. */
export async function fetchAllLogs(): Promise<Log[]> {
  return (await fetchAllLogsWithSource()).logs;
}

/** All logs, plus whether they came from the on-device cache (offline: may be incomplete). */
export async function fetchAllLogsWithSource(): Promise<{ logs: Log[]; fromCache: boolean }> {
  const q = query(collection(db, 'logs'), orderBy('timestamp', 'asc'));
  try {
    const snap = await getDocs(q);
    return { logs: toLogs(snap.docs), fromCache: snap.metadata.fromCache };
  } catch {
    return { logs: toLogs((await getDocsFromCache(q)).docs), fromCache: true };
  }
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Merge a Date (for its calendar date) with "HH:MM" string (for the time). */
export function combineDateTime(date: Date, timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  const result = new Date(date);
  result.setHours(h, m, 0, 0);
  return result;
}

/** Format a Firestore-style timestamp for display ("8:30 AM"). */
export function formatLogTime(ts: { seconds: number }): string {
  return new Date(ts.seconds * 1000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "HH:MM" string for <input type="time"> defaulting to right now. */
export function nowTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Sum nutrition from logs that carry nutrition data (meals + ingredients). */
export function dailyNutritionTotal(logs: Log[]): Nutrition {
  const items: Nutrition[] = [];

  for (const log of logs) {
    if (log.type === 'meal' && log.totalNutrition) {
      items.push(log.totalNutrition);
    } else if (log.type === 'ingredient' && log.nutrition) {
      items.push(log.nutrition);
    }
  }

  return sumNutrition(items);
}

// ─── Resolved item used when logging a meal ────────────────────────────────────

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export interface ResolvedMealItem {
  /** null for an ingredient added on the fly while logging (not on the card). */
  variable: Variable | null;
  ingredient: Ingredient;
  /** Quantity in the ingredient's baseUnits. */
  quantity: number;
  /** Unit the user measured in. */
  unit: string;
  enabled: boolean;
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

export const useLog = () => {
  const [logs, setLogs] = useState<Log[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const historyFull = useAppStore((s) => s.logHistoryFull);
  const setLogHistoryFull = useAppStore((s) => s.setLogHistoryFull);
  /** Which window the current `logs` cover (lags historyFull until the snapshot arrives). */
  const [loadedFull, setLoadedFull] = useState(historyFull);

  useEffect(() => {
    const q = historyFull
      ? query(collection(db, 'logs'), orderBy('timestamp', 'asc'))
      : query(
          collection(db, 'logs'),
          where('timestamp', '>=', FsTimestamp.fromDate(RECENT_SINCE)),
          orderBy('timestamp', 'asc'),
        );
    const unsub = onSnapshot(q, (snap) => {
      setLogs(toLogs(snap.docs));
      setLoadedFull(historyFull);
      setIsLoading(false);
    });
    return unsub;
  }, [historyFull]);

  const loadFullHistory = useCallback(() => setLogHistoryFull(true), [setLogHistoryFull]);
  /** Earliest date covered by `logs`, or null when the full history is loaded. */
  const loadedSince = loadedFull ? null : RECENT_SINCE;
  const loadingHistory = historyFull && !loadedFull;

  /** Filter all loaded logs to a single calendar day. */
  const logsForDate = useCallback(
    (date: Date): Log[] =>
      logs.filter((log) =>
        isSameDay(new Date(log.timestamp.seconds * 1000), date),
      ),
    [logs],
  );

  // ── Add meal log ──────────────────────────────────────────────────────────

  const addMealLog = useCallback(
    async (
      meal: Meal,
      items: ResolvedMealItem[],
      timestamp: Date,
    ): Promise<string> => {
      const logItems: LogItem[] = items.map((item) => ({
        variableId: item.variable?.id ?? null,
        ingredientId: item.ingredient.id,
        ingredientName: item.ingredient.name,
        quantity: item.quantity,
        unit: item.unit,
        amount: round3(fromBase(item.ingredient, item.quantity, item.unit)),
        enabled: item.enabled,
        nutrition: calcIngredientNutrition(item.ingredient, item.quantity),
      }));

      const totalNutrition = sumNutrition(
        logItems.filter((i) => i.enabled).map((i) => i.nutrition),
      );

      const now = FsTimestamp.now();
      const ref = newDocRef('logs');
      syncWrite(setDoc(ref, {
        type: 'meal',
        mealId: meal.id,
        mealName: meal.name,
        items: logItems,
        totalNutrition,
        timestamp: FsTimestamp.fromDate(timestamp),
        notes: null,
        createdAt: now,
      }), 'Log entry');

      toast.success(`"${meal.name}" logged!`);
      return ref.id;
    },
    [],
  );

  // ── Add ingredient log ────────────────────────────────────────────────────

  const addIngredientLog = useCallback(
    async (
      ingredient: Ingredient,
      quantity: number,
      unit: string,
      timestamp: Date,
    ): Promise<string> => {
      const nutrition = calcIngredientNutrition(ingredient, quantity);
      const now = FsTimestamp.now();

      const ref = newDocRef('logs');
      syncWrite(setDoc(ref, {
        type: 'ingredient',
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
        quantity,
        unit,
        amount: round3(fromBase(ingredient, quantity, unit)),
        nutrition,
        timestamp: FsTimestamp.fromDate(timestamp),
        notes: null,
        createdAt: now,
      }), 'Log entry');

      toast.success(`"${ingredient.name}" logged!`);
      return ref.id;
    },
    [],
  );

  // ── Add weight log ────────────────────────────────────────────────────────

  const addWeightLog = useCallback(
    async (
      weight: number,
      unit: 'lbs' | 'kg',
      timestamp: Date,
    ): Promise<string> => {
      const r1 = (n: number) => Math.round(n * 10) / 10;
      const weight_lbs = unit === 'lbs' ? weight : r1(weight * 2.20462);
      const weight_kg = unit === 'kg' ? weight : r1(weight / 2.20462);
      const now = FsTimestamp.now();

      const ref = newDocRef('logs');
      syncWrite(setDoc(ref, {
        type: 'weight',
        weight_lbs,
        weight_kg,
        timestamp: FsTimestamp.fromDate(timestamp),
        notes: null,
        createdAt: now,
      }), 'Log entry');

      toast.success('Weight logged!');
      return ref.id;
    },
    [],
  );

  // ── Update (edit an existing entry) ──────────────────────────────────────

  const updateLog = useCallback((id: string, patch: Partial<Omit<Log, 'id' | 'timestamp'>> & { timestamp?: Date }) => {
    const { timestamp, ...rest } = patch;
    const data: Record<string, unknown> = { ...rest };
    if (timestamp) data.timestamp = FsTimestamp.fromDate(timestamp);
    // Firestore rejects undefined values.
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    syncWrite(updateDoc(doc(db, 'logs', id), data), 'Entry update');
    toast.success('Entry updated');
  }, []);

  // ── Delete ────────────────────────────────────────────────────────────────

  /** Deletes right away; a 5-second toast offers Undo. */
  const deleteLog = useCallback((log: Log): void => {
    removeWithUndo([{ collection: 'logs', item: log }], 'entry');
  }, []);

  return {
    logs,
    isLoading,
    logsForDate,
    addMealLog,
    addIngredientLog,
    addWeightLog,
    updateLog,
    deleteLog,
    historyFull: loadedFull,
    loadedSince,
    loadingHistory,
    loadFullHistory,
  };
};
