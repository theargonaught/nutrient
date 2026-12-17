import { Log, Nutrition, NutrientDef } from '../types';
import { BASE_NUTRIENT_KEYS } from './nutrients';

/** Time-of-day slots used to spot meals with nothing logged. Hours are local, end-exclusive. */
export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', from: 4, to: 11, hint: '4am–11am' },
  { key: 'lunch', label: 'Lunch', from: 11, to: 16, hint: '11am–4pm' },
  { key: 'dinner', label: 'Dinner', from: 16, to: 24, hint: 'after 4pm' },
] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number]['key'];

export interface NutrientInfo {
  key: string;
  label: string;
  unit: string;
}

const BASE_INFO: Record<string, NutrientInfo> = {
  calories: { key: 'calories', label: 'Calories', unit: 'cal' },
  protein_g: { key: 'protein_g', label: 'Protein', unit: 'g' },
  carbohydrates_g: { key: 'carbohydrates_g', label: 'Carbs', unit: 'g' },
  fat_g: { key: 'fat_g', label: 'Fat', unit: 'g' },
  fiber_g: { key: 'fiber_g', label: 'Fiber', unit: 'g' },
  sugar_g: { key: 'sugar_g', label: 'Sugar', unit: 'g' },
};
const BASE_ORDER = ['calories', 'protein_g', 'carbohydrates_g', 'fat_g', 'fiber_g', 'sugar_g'];

export interface DaySummary {
  /** Local start of day. */
  date: Date;
  totals: Record<string, number>;
  foodEntries: number;
  slots: Record<MealSlot, boolean>;
  /** Latest weight reading that day, in lbs and kg. */
  weight: { lbs: number | null; kg: number | null } | null;
}

export interface NutrientStat extends NutrientInfo {
  /** Average per day with food logged. */
  avg: number;
  min: number;
  max: number;
}

export interface WeightStats {
  readings: number;
  first: { date: Date; value: number };
  last: { date: Date; value: number };
  change: number;
  low: number;
  high: number;
  /** Change per week across the span between first and last reading. */
  perWeek: number | null;
}

export interface RangeSummary {
  start: Date;
  end: Date;
  days: DaySummary[];
  daysLogged: number;
  foodEntries: number;
  nutrients: NutrientStat[];
  weight: WeightStats | null;
  /** Days in the range with no food logged. */
  emptyDays: Date[];
  /** Count of days (among days with food) missing each slot. */
  slotMisses: Record<MealSlot, number>;
}

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function logNutrition(log: Log): Nutrition | null {
  if (log.type === 'meal') return log.totalNutrition ?? null;
  if (log.type === 'ingredient') return log.nutrition ?? null;
  return null;
}

function slotFor(date: Date): MealSlot | null {
  const h = date.getHours();
  const slot = MEAL_SLOTS.find((s) => h >= s.from && h < s.to);
  return slot ? slot.key : null;
}

/**
 * Summarise logs over [start, end]. The range is clamped so it never runs past
 * today, and "all time" ranges start at the first log rather than 1970.
 */
export function summarizeRange(
  allLogs: Log[],
  rangeStart: Date,
  rangeEnd: Date,
  nutrientDefs: NutrientDef[],
  weightUnit: 'lbs' | 'kg',
): RangeSummary {
  const now = new Date();
  const end = rangeEnd > now ? now : rangeEnd;
  const logs = allLogs.filter((l) => {
    const t = l.timestamp.seconds * 1000;
    return t >= rangeStart.getTime() && t <= end.getTime();
  });

  let start = startOfDay(rangeStart);
  const firstLog = logs.reduce<number | null>(
    (m, l) => (m === null || l.timestamp.seconds < m ? l.timestamp.seconds : m),
    null,
  );
  // "All time" (or any range far earlier than the data) starts at the first log.
  if (rangeStart.getTime() === 0) {
    start = startOfDay(firstLog !== null ? new Date(firstLog * 1000) : end);
  }

  // One bucket per calendar day in range.
  const days: DaySummary[] = [];
  const byKey = new Map<string, DaySummary>();
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const day: DaySummary = {
      date: new Date(d),
      totals: {},
      foodEntries: 0,
      slots: { breakfast: false, lunch: false, dinner: false },
      weight: null,
    };
    days.push(day);
    byKey.set(dayKey(d), day);
  }

  const customKeys = new Set<string>();
  const sorted = [...logs].sort((a, b) => a.timestamp.seconds - b.timestamp.seconds);
  for (const log of sorted) {
    const when = new Date(log.timestamp.seconds * 1000);
    const day = byKey.get(dayKey(when));
    if (!day) continue;
    if (log.type === 'weight') {
      day.weight = { lbs: log.weight_lbs ?? null, kg: log.weight_kg ?? null };
      continue;
    }
    const n = logNutrition(log);
    if (!n) continue;
    day.foodEntries += 1;
    const slot = slotFor(when);
    if (slot) day.slots[slot] = true;
    for (const [k, v] of Object.entries(n)) {
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      day.totals[k] = (day.totals[k] ?? 0) + v;
      if (!BASE_NUTRIENT_KEYS.includes(k as keyof Nutrition)) customKeys.add(k);
    }
  }

  const fed = days.filter((d) => d.foodEntries > 0);
  const defByKey = new Map(nutrientDefs.map((d) => [d.key, d]));
  const infos: NutrientInfo[] = [
    ...BASE_ORDER.map((k) => BASE_INFO[k]),
    ...[...customKeys]
      .map((k) => {
        const def = defByKey.get(k);
        return { key: k, label: def?.label ?? k.replace(/_/g, ' '), unit: def?.unit ?? '' };
      })
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
  const nutrients: NutrientStat[] = infos.map((info) => {
    const vals = fed.map((d) => d.totals[info.key] ?? 0);
    return {
      ...info,
      avg: vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0,
      min: vals.length ? Math.min(...vals) : 0,
      max: vals.length ? Math.max(...vals) : 0,
    };
  });

  // Weight: one reading per day (latest), in the preferred unit.
  const readings = days
    .map((d) => {
      if (!d.weight) return null;
      const v = weightUnit === 'lbs' ? d.weight.lbs : d.weight.kg;
      return v == null ? null : { date: d.date, value: v };
    })
    .filter((r): r is { date: Date; value: number } => r !== null);
  let weight: WeightStats | null = null;
  if (readings.length > 0) {
    const first = readings[0];
    const last = readings[readings.length - 1];
    const spanDays = (last.date.getTime() - first.date.getTime()) / 86_400_000;
    weight = {
      readings: readings.length,
      first,
      last,
      change: last.value - first.value,
      low: Math.min(...readings.map((r) => r.value)),
      high: Math.max(...readings.map((r) => r.value)),
      perWeek: spanDays >= 7 ? ((last.value - first.value) / spanDays) * 7 : null,
    };
  }

  const slotMisses = { breakfast: 0, lunch: 0, dinner: 0 } as Record<MealSlot, number>;
  for (const d of fed) for (const s of MEAL_SLOTS) if (!d.slots[s.key]) slotMisses[s.key] += 1;

  return {
    start,
    end,
    days,
    daysLogged: fed.length,
    foodEntries: fed.reduce((s, d) => s + d.foodEntries, 0),
    nutrients,
    weight,
    emptyDays: days.filter((d) => d.foodEntries === 0).map((d) => d.date),
    slotMisses,
  };
}

/** Collapse a sorted list of days into runs, e.g. [[Mar 1, Mar 3], [Mar 7, Mar 7]]. */
export function dayRuns(dates: Date[]): [Date, Date][] {
  const runs: [Date, Date][] = [];
  for (const d of dates) {
    const last = runs[runs.length - 1];
    if (last) {
      const next = new Date(last[1]);
      next.setDate(next.getDate() + 1);
      if (dayKey(next) === dayKey(d)) {
        last[1] = d;
        continue;
      }
    }
    runs.push([d, d]);
  }
  return runs;
}
