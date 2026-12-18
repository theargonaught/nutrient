import { Ingredient, Log, Nutrition, NutrientDef } from '../types';
import { loggedAmountText } from './units';
import { customEntries } from './nutrients';
import { toCSV, toTSV } from './csv';

// The import (src/utils/importData.ts) reads these same columns by header
// name, so an exported file can be imported back. Keep the two in sync.

// ─── Formatting helpers ────────────────────────────────────────────────────────

function fmtDate(ts: { seconds: number }): string {
  return new Date(ts.seconds * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function fmtTime(ts: { seconds: number }): string {
  return new Date(ts.seconds * 1000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Full precision without float noise (146.39999999999998 → 146.4). */
export function num(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '';
  return String(Number(n.toPrecision(10)));
}

/** Custom nutrients as "Sodium (mg)=230; Caffeine (mg)=95". */
export function formatOtherNutrients(n: Nutrition | null | undefined, defs: NutrientDef[]): string {
  if (!n) return '';
  return customEntries(n)
    .filter(([, v]) => typeof v === 'number' && v !== 0)
    .map(([key, v]) => {
      const d = defs.find((x) => x.key === key);
      const label = d ? `${d.label}${d.unit ? ` (${d.unit})` : ''}` : key;
      return `${label}=${num(v)}`;
    })
    .join('; ');
}

// ─── Log columns ───────────────────────────────────────────────────────────────

export const EXPORT_COLUMNS = [
  'Date',
  'Time',
  'Type',
  'Name',
  'Calories',
  'Protein (g)',
  'Carbs (g)',
  'Fat (g)',
  'Fiber (g)',
  'Sugar (g)',
  'Other nutrients',
  'Weight (lbs)',
  'Weight (kg)',
  'Amount',
  'Unit',
  'Base quantity',
  'Details',
  'Notes',
  'ID',
] as const;

function baseNutrients(n: Nutrition): string[] {
  return [num(n.calories), num(n.protein_g), num(n.carbohydrates_g), num(n.fat_g), num(n.fiber_g), num(n.sugar_g)];
}

function logToRow(log: Log, defs: NutrientDef[]): string[] | null {
  const date = fmtDate(log.timestamp);
  const time = fmtTime(log.timestamp);
  const notes = log.notes ?? '';

  if (log.type === 'meal' && log.totalNutrition) {
    const n = log.totalNutrition;
    const details = (log.items ?? [])
      .filter((i) => i.enabled)
      .map((i) => `${i.ingredientName} ${loggedAmountText(i.amount, i.quantity, i.unit)}`)
      .join('; ');
    return [
      date, time, 'Meal', log.mealName ?? '',
      ...baseNutrients(n), formatOtherNutrients(n, defs),
      '', '', '', '', '', details, notes, log.id,
    ];
  }

  if (log.type === 'ingredient' && log.nutrition) {
    const n = log.nutrition;
    return [
      date, time, 'Ingredient', log.ingredientName ?? '',
      ...baseNutrients(n), formatOtherNutrients(n, defs),
      '', '',
      num(log.amount ?? log.quantity), log.unit ?? '', num(log.quantity),
      loggedAmountText(log.amount, log.quantity, log.unit), notes, log.id,
    ];
  }

  if (log.type === 'weight') {
    return [
      date, time, 'Weight', '',
      '', '', '', '', '', '', '',
      num(log.weight_lbs), num(log.weight_kg),
      '', '', '', '', notes, log.id,
    ];
  }

  return null;
}

function logRows(logs: Log[], defs: NutrientDef[]): string[][] {
  return [...logs]
    .sort((a, b) => a.timestamp.seconds - b.timestamp.seconds)
    .map((l) => logToRow(l, defs))
    .filter((r): r is string[] => r !== null);
}

export function generateCSV(logs: Log[], defs: NutrientDef[] = []): string {
  return toCSV(EXPORT_COLUMNS, logRows(logs, defs));
}

export function generateTSV(logs: Log[], defs: NutrientDef[] = []): string {
  return toTSV(EXPORT_COLUMNS, logRows(logs, defs));
}

// ─── Ingredient columns ────────────────────────────────────────────────────────

export const INGREDIENT_COLUMNS = [
  'Name',
  'Brand',
  'Base unit',
  'Serving size',
  'Grams per mL',
  'Volume weight',
  'Calories per unit',
  'Protein (g) per unit',
  'Carbs (g) per unit',
  'Fat (g) per unit',
  'Fiber (g) per unit',
  'Sugar (g) per unit',
  'Other nutrients per unit',
  'Label ingredients',
  'Source',
  'ID',
] as const;

export function generateIngredientsCSV(ingredients: Ingredient[], defs: NutrientDef[] = []): string {
  const rows = [...ingredients]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((i) => [
      i.name,
      i.brand ?? '',
      i.baseUnit,
      num(i.servingSize),
      num(i.gramsPerMl),
      i.volumeWeight ? `${num(i.volumeWeight.amount)} ${i.volumeWeight.unit} = ${num(i.volumeWeight.grams)} g` : '',
      ...baseNutrients(i.perUnit),
      formatOtherNutrients(i.perUnit, defs),
      i.labelIngredients ?? '',
      i.source,
      i.id,
    ]);
  return toCSV(INGREDIENT_COLUMNS, rows);
}

// ─── Download trigger ──────────────────────────────────────────────────────────

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
