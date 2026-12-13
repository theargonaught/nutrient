import { Log } from '../types';
import { loggedAmountText } from './units';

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

function rnd(n: number | null | undefined): string {
  if (n == null) return '';
  return String(Math.round(n * 10) / 10);
}

// ─── Column schema ─────────────────────────────────────────────────────────────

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
  'Weight (lbs)',
  'Weight (kg)',
  'Details',
  'Notes',
];

// ─── Row builder ───────────────────────────────────────────────────────────────

function logToRow(log: Log): (string | number)[] | null {
  const date = fmtDate(log.timestamp);
  const time = fmtTime(log.timestamp);

  if (log.type === 'meal' && log.totalNutrition) {
    const n = log.totalNutrition;
    const details = (log.items ?? [])
      .filter((i) => i.enabled)
      .map((i) => `${i.ingredientName} ${loggedAmountText(i.amount, i.quantity, i.unit)}`)
      .join('; ');
    return [
      date, time, 'Meal', log.mealName ?? '',
      rnd(n.calories), rnd(n.protein_g), rnd(n.carbohydrates_g),
      rnd(n.fat_g), rnd(n.fiber_g), rnd(n.sugar_g),
      '', '', details, log.notes ?? '',
    ];
  }

  if (log.type === 'ingredient' && log.nutrition) {
    const n = log.nutrition;
    return [
      date, time, 'Ingredient', log.ingredientName ?? '',
      rnd(n.calories), rnd(n.protein_g), rnd(n.carbohydrates_g),
      rnd(n.fat_g), rnd(n.fiber_g), rnd(n.sugar_g),
      '', '', loggedAmountText(log.amount, log.quantity, log.unit), log.notes ?? '',
    ];
  }

  if (log.type === 'weight') {
    return [
      date, time, 'Weight', '',
      '', '', '', '', '', '',
      rnd(log.weight_lbs), rnd(log.weight_kg),
      '', log.notes ?? '',
    ];
  }

  return null;
}

// ─── CSV ───────────────────────────────────────────────────────────────────────

function csvEscape(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateCSV(logs: Log[]): string {
  const sorted = [...logs].sort((a, b) => a.timestamp.seconds - b.timestamp.seconds);
  const rows = sorted.map(logToRow).filter((r): r is (string | number)[] => r !== null);
  return [EXPORT_COLUMNS.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
}

// ─── TSV ───────────────────────────────────────────────────────────────────────

export function generateTSV(logs: Log[]): string {
  const sorted = [...logs].sort((a, b) => a.timestamp.seconds - b.timestamp.seconds);
  const rows = sorted.map(logToRow).filter((r): r is (string | number)[] => r !== null);
  // TSV: replace any tabs in values with spaces (rare but safe)
  const clean = (v: string | number) => String(v).replace(/\t/g, ' ');
  return [EXPORT_COLUMNS.join('\t'), ...rows.map((r) => r.map(clean).join('\t'))].join('\n');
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
