import { Ingredient } from '../types';

// ─── Unit table ────────────────────────────────────────────────────────────────
// Every concrete unit belongs to a dimension and has a factor into that
// dimension's reference unit (g for mass, ml for volume, 1 for count).
// "serving" is a pseudo-unit resolved per ingredient via servingSize.

export type Dimension = 'mass' | 'volume' | 'count';

interface UnitDef {
  dim: Dimension;
  factor: number;
}

export const UNITS = {
  g: { dim: 'mass', factor: 1 },
  kg: { dim: 'mass', factor: 1000 },
  oz: { dim: 'mass', factor: 28.349523 },
  lb: { dim: 'mass', factor: 453.59237 },
  ml: { dim: 'volume', factor: 1 },
  l: { dim: 'volume', factor: 1000 },
  tsp: { dim: 'volume', factor: 4.928922 },
  tbsp: { dim: 'volume', factor: 14.786765 },
  'fl oz': { dim: 'volume', factor: 29.57353 },
  cup: { dim: 'volume', factor: 236.58824 },
  piece: { dim: 'count', factor: 1 },
} as const satisfies Record<string, UnitDef>;

export type ConcreteUnit = keyof typeof UNITS;
export const SERVING = 'serving';
export type AmountUnit = ConcreteUnit | typeof SERVING;

export const VOLUME_UNITS = ['cup', 'tbsp', 'tsp', 'fl oz', 'ml'] as const;
export type VolumeUnit = (typeof VOLUME_UNITS)[number];

/** Display order in unit pickers. */
const UNIT_ORDER: ConcreteUnit[] = [
  'g', 'oz', 'cup', 'tbsp', 'tsp', 'fl oz', 'ml', 'piece', 'kg', 'lb', 'l',
];

function def(unit: string): UnitDef | undefined {
  return (UNITS as Record<string, UnitDef>)[unit];
}

// ─── Conversion ────────────────────────────────────────────────────────────────

/**
 * How many of the ingredient's baseUnits one `unit` equals, or null when the
 * ingredient lacks the data to convert (e.g. grams → cups with no density).
 */
export function baseUnitsPer(ingredient: Ingredient, unit: string): number | null {
  if (unit === ingredient.baseUnit) return 1;
  if (unit === SERVING) {
    const ss = ingredient.servingSize;
    return ss && ss > 0 ? ss : null;
  }
  const from = def(unit);
  const to = def(ingredient.baseUnit);
  if (!from || !to) return null;
  if (from.dim === to.dim) return from.factor / to.factor;

  const density = ingredient.gramsPerMl;
  if (!density || density <= 0) return null;
  if (from.dim === 'mass' && to.dim === 'volume') {
    return from.factor / density / to.factor;
  }
  if (from.dim === 'volume' && to.dim === 'mass') {
    return (from.factor * density) / to.factor;
  }
  return null;
}

/** Convert an amount in `unit` to the ingredient's baseUnits (what perUnit nutrition scales by). */
export function toBase(ingredient: Ingredient, amount: number, unit: string): number {
  const per = baseUnitsPer(ingredient, unit);
  return per === null ? amount : amount * per;
}

/** Convert a baseUnit quantity into `unit`. Falls back to the raw quantity if not convertible. */
export function fromBase(ingredient: Ingredient, baseQty: number, unit: string): number {
  const per = baseUnitsPer(ingredient, unit);
  return per === null || per === 0 ? baseQty : baseQty / per;
}

/** Units this ingredient can be measured in, most useful first. */
export function availableUnits(ingredient: Ingredient): AmountUnit[] {
  const units: AmountUnit[] = [];
  if (ingredient.servingSize && ingredient.servingSize > 0) units.push(SERVING);
  for (const u of UNIT_ORDER) {
    if (baseUnitsPer(ingredient, u) !== null) units.push(u);
  }
  return units;
}

/**
 * The unit to show for a stored (baseQty, unit) pair. Falls back to the
 * ingredient's baseUnit if the stored unit is no longer convertible (e.g. its
 * serving size or density was cleared after the meal was saved).
 */
export function resolveUnit(ingredient: Ingredient, unit: string | null | undefined): AmountUnit {
  if (unit && baseUnitsPer(ingredient, unit) !== null) return unit as AmountUnit;
  return ingredient.baseUnit as AmountUnit;
}

/** Default unit when an ingredient is first added somewhere. */
export function defaultUnit(ingredient: Ingredient): AmountUnit {
  return ingredient.servingSize && ingredient.servingSize > 0
    ? SERVING
    : (ingredient.baseUnit as AmountUnit);
}

/** A sensible starting amount for that default unit. */
export function defaultAmount(unit: AmountUnit): number {
  switch (unit) {
    case 'g':
    case 'ml':
      return 100;
    case 'fl oz':
      return 8;
    default:
      return 1;
  }
}

// ─── Slider ranges ─────────────────────────────────────────────────────────────

const SLIDER: Record<AmountUnit, { max: number; step: number }> = {
  g: { max: 500, step: 5 },
  kg: { max: 2, step: 0.05 },
  oz: { max: 16, step: 0.5 },
  lb: { max: 4, step: 0.1 },
  ml: { max: 750, step: 10 },
  l: { max: 2, step: 0.05 },
  tsp: { max: 6, step: 0.25 },
  tbsp: { max: 8, step: 0.5 },
  'fl oz': { max: 24, step: 0.5 },
  cup: { max: 4, step: 0.25 },
  piece: { max: 10, step: 1 },
  serving: { max: 4, step: 0.25 },
};

export function sliderRange(unit: AmountUnit, current: number): { max: number; step: number } {
  const base = SLIDER[unit] ?? { max: 100, step: 1 };
  if (current <= base.max) return base;
  // Grow the track so a typed value beyond the usual range stays reachable.
  const max = Math.ceil((current * 1.5) / base.step) * base.step;
  return { max, step: base.step };
}

// ─── Parsing & formatting ──────────────────────────────────────────────────────

const UNICODE_FRACTIONS: Record<string, string> = {
  '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8',
};

/** Parse "1.5", "3/4", "1 1/2", "1½" → number. Returns null if unparseable. */
export function parseAmount(text: string): number | null {
  let s = text.trim();
  for (const [ch, frac] of Object.entries(UNICODE_FRACTIONS)) {
    s = s.replace(ch, ` ${frac}`);
  }
  s = s.replace(',', '.').trim();
  if (!s) return null;

  const mixed = s.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const d = Number(mixed[3]);
    return d === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / d;
  }
  const frac = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (frac) {
    const d = Number(frac[2]);
    return d === 0 ? null : Number(frac[1]) / d;
  }
  if (/^\d*\.?\d+$|^\d+\.$/.test(s)) return Number(s);
  return null;
}

const NICE_FRACTIONS: [number, string][] = [
  [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'],
  [2 / 3, '2/3'], [3 / 4, '3/4'],
];
const FRACTION_UNITS = new Set<string>(['cup', 'tbsp', 'tsp', SERVING]);

/** Human-friendly amount: kitchen fractions for cup/tbsp/tsp/serving, decimals otherwise. */
export function formatAmount(amount: number, unit?: string): string {
  if (!isFinite(amount)) return '0';
  if (unit && FRACTION_UNITS.has(unit) && amount > 0) {
    const whole = Math.floor(amount);
    const rem = amount - whole;
    if (rem < 0.01) return String(whole);
    const nice = NICE_FRACTIONS.find(([v]) => Math.abs(v - rem) < 0.01);
    if (nice) return whole > 0 ? `${whole} ${nice[1]}` : nice[1];
  }
  const decimals = amount >= 100 ? 0 : amount >= 10 ? 1 : 2;
  return String(Number(amount.toFixed(decimals)));
}

/** Pluralized unit label for display ("2 cups", "1 serving", "100 g"). */
export function unitLabel(unit: string, amount = 1): string {
  const plural = Math.abs(amount - 1) > 0.001 && amount > 1;
  if (unit === SERVING) return plural ? 'servings' : 'serving';
  if (unit === 'cup') return plural ? 'cups' : 'cup';
  if (unit === 'piece') return plural ? 'pieces' : 'piece';
  return unit;
}

export function describeAmount(amount: number, unit: string): string {
  return `${formatAmount(amount, unit)} ${unitLabel(unit, amount)}`;
}

/** Text for a logged amount; older logs have no `amount` and store quantity in baseUnits. */
export function loggedAmountText(
  amount: number | null | undefined,
  quantity: number | null | undefined,
  unit: string | null | undefined,
): string {
  if (!unit) return quantity != null ? formatAmount(quantity) : '';
  return describeAmount(amount ?? quantity ?? 0, unit);
}

// ─── Household-measure text (USDA) ─────────────────────────────────────────────

const UNIT_WORDS: [RegExp, VolumeUnit][] = [
  [/\b(fl\.?\s*oz|fluid\s+ounces?)\b/i, 'fl oz'],
  [/\b(tbsp|tbs|tablespoons?)\b/i, 'tbsp'],
  [/\b(tsp|teaspoons?)\b/i, 'tsp'],
  [/\bcups?\b/i, 'cup'],
  [/\b(ml|milliliters?|millilitres?)\b/i, 'ml'],
];

/**
 * Parse a household measure like "3/4 cup", "2 Tbsp", "1 cup (240 mL)" into
 * an amount + volume unit. Returns null if no volume unit is recognisable.
 */
export function parseVolumeMeasure(text: string): { amount: number; unit: VolumeUnit } | null {
  for (const [re, unit] of UNIT_WORDS) {
    const m = text.match(re);
    if (!m || m.index === undefined) continue;
    const before = text.slice(0, m.index).trim();
    const amt = before ? parseAmount(before) : 1;
    return { amount: amt && amt > 0 ? amt : 1, unit };
  }
  return null;
}
