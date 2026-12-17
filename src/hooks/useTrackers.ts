import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  setDoc,
  updateDoc,
  doc,
  onSnapshot,
  Timestamp as FsTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from '../utils/firestoreWrite';
import { removeWithUndo } from '../utils/undoDelete';
import { Tracker, Log, LogType, NutrientDef } from '../types';
import toast from 'react-hot-toast';

// ─── Metric definitions ────────────────────────────────────────────────────────

export interface MetricDef {
  key: string;
  label: string;
  unit: string;
  aggregation: 'sum' | 'latest';
  logType: LogType | 'all';
}

/** Built-in metrics, always available regardless of the ingredient library. */
export const BASE_METRICS: MetricDef[] = [
  { key: 'calories',         label: 'Calories', unit: 'cal', aggregation: 'sum',    logType: 'all'    },
  { key: 'protein_g',        label: 'Protein',  unit: 'g',   aggregation: 'sum',    logType: 'all'    },
  { key: 'carbohydrates_g',  label: 'Carbs',    unit: 'g',   aggregation: 'sum',    logType: 'all'    },
  { key: 'fat_g',            label: 'Fat',      unit: 'g',   aggregation: 'sum',    logType: 'all'    },
  { key: 'fiber_g',          label: 'Fiber',    unit: 'g',   aggregation: 'sum',    logType: 'all'    },
  { key: 'sugar_g',          label: 'Sugar',    unit: 'g',   aggregation: 'sum',    logType: 'all'    },
  { key: 'weight_lbs',       label: 'Weight (lbs)', unit: 'lbs', aggregation: 'latest', logType: 'weight' },
  { key: 'weight_kg',        label: 'Weight (kg)',  unit: 'kg',  aggregation: 'latest', logType: 'weight' },
];

/**
 * Full list of metrics available to pick from when creating/editing a
 * tracker: the built-ins plus one entry per custom nutrient that's been
 * defined on any ingredient (via the "Custom Nutrients" section of the
 * ingredient form).
 */
export function getAvailableMetrics(nutrientDefs: NutrientDef[]): MetricDef[] {
  const baseKeys = new Set(BASE_METRICS.map((m) => m.key));
  const custom: MetricDef[] = nutrientDefs
    .filter((d) => !baseKeys.has(d.key)) // avoid dupes if a custom name collides with a built-in
    .map((d) => ({
      key: d.key,
      label: d.label,
      unit: d.unit,
      aggregation: 'sum',
      logType: 'all',
    }));
  return [...BASE_METRICS, ...custom];
}

export const TRACKER_COLORS = [
  '#2563eb', // blue
  '#16a34a', // green
  '#d97706', // amber
  '#dc2626', // red
  '#9333ea', // purple
  '#0891b2', // cyan
  '#db2777', // pink
  '#65a30d', // lime
];

// ─── Default tracker seed data ─────────────────────────────────────────────────

const DEFAULT_TRACKERS = [
  { label: 'Calories',  metric: 'calories',        unit: 'cal', aggregation: 'sum'    as const, logType: 'all'    as const, goal: 2000, color: '#2563eb', sortOrder: 0 },
  { label: 'Protein',   metric: 'protein_g',       unit: 'g',   aggregation: 'sum'    as const, logType: 'all'    as const, goal: 150,  color: '#16a34a', sortOrder: 1 },
  { label: 'Carbs',     metric: 'carbohydrates_g', unit: 'g',   aggregation: 'sum'    as const, logType: 'all'    as const, goal: null, color: '#d97706', sortOrder: 2 },
  { label: 'Fat',       metric: 'fat_g',           unit: 'g',   aggregation: 'sum'    as const, logType: 'all'    as const, goal: null, color: '#dc2626', sortOrder: 3 },
  { label: 'Fiber',     metric: 'fiber_g',         unit: 'g',   aggregation: 'sum'    as const, logType: 'all'    as const, goal: 25,   color: '#65a30d', sortOrder: 4 },
];

// ─── Pure computation helper ───────────────────────────────────────────────────

/**
 * Compute the current value for a tracker given the logs within the
 * dashboard's selected date range.
 *   sum    → cumulative total from meal + ingredient logs in range
 *   latest → most recent weight reading in range (null if none falls in range)
 */
export function computeTrackerValue(tracker: Tracker, rangeLogs: Log[]): number | null {
  if (tracker.aggregation === 'sum') {
    let total = 0;
    for (const log of rangeLogs) {
      if (log.type === 'meal' && log.totalNutrition) {
        total += log.totalNutrition[tracker.metric] ?? 0;
      } else if (log.type === 'ingredient' && log.nutrition) {
        total += log.nutrition[tracker.metric] ?? 0;
      }
    }
    return total;
  }

  if (tracker.aggregation === 'latest') {
    const weightLogs = rangeLogs
      .filter((l) => l.type === 'weight')
      .sort((a, b) => b.timestamp.seconds - a.timestamp.seconds);
    const latest = weightLogs[0];
    if (!latest) return null;
    return tracker.metric === 'weight_lbs'
      ? (latest.weight_lbs ?? null)
      : (latest.weight_kg ?? null);
  }

  return null;
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

export const useTrackers = () => {
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  /** True once the server (not just the offline cache) has confirmed the list. */
  const [serverConfirmed, setServerConfirmed] = useState(false);

  useEffect(() => {
    // includeMetadataChanges so we hear when a cached result is confirmed by
    // the server — needed so an empty offline cache isn't mistaken for "no
    // trackers yet" and seeded (which would duplicate them after sync).
    const unsub = onSnapshot(collection(db, 'trackers'), { includeMetadataChanges: true }, (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Tracker[];
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      setTrackers(list);
      setIsLoading(false);
      if (!snap.metadata.fromCache) setServerConfirmed(true);
    });
    return unsub;
  }, []);

  /** Writes the 5 default trackers. Call once when none exist. */
  const seedDefaults = useCallback(async () => {
    const now = FsTimestamp.now();
    for (const data of DEFAULT_TRACKERS) {
      syncWrite(setDoc(newDocRef('trackers'), { ...data, createdAt: now, updatedAt: now }), 'Default tracker');
    }
  }, []);

  const addTracker = useCallback(
    async (data: Omit<Tracker, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = FsTimestamp.now();
      syncWrite(setDoc(newDocRef('trackers'), { ...data, createdAt: now, updatedAt: now }), 'Tracker');
      toast.success('Tracker added!');
    },
    [],
  );

  const updateTracker = useCallback(
    async (id: string, data: Partial<Omit<Tracker, 'id' | 'createdAt'>>) => {
      syncWrite(
        updateDoc(doc(db, 'trackers', id), { ...data, updatedAt: FsTimestamp.now() }),
        'Tracker update',
      );
      toast.success('Tracker updated!');
    },
    [],
  );

  /** Deletes right away; a 5-second toast offers Undo. */
  const deleteTracker = useCallback((tracker: Tracker) => {
    removeWithUndo([{ collection: 'trackers', item: tracker }], 'tracker');
  }, []);

  return {
    trackers,
    isLoading,
    serverConfirmed,
    seedDefaults,
    addTracker,
    updateTracker,
    deleteTracker,
  };
};
