// Turns an exported (or hand-made) CSV/TSV into a list of documents to add.
// Pure: no Firestore calls here, so it can be previewed and tested. Writing
// happens in src/utils/importCommit.ts.

import { Ingredient, Log, Nutrition, NutrientDef } from '../types';
import { detectDelimiter, parseDelimited } from './csv';
import { BASE_NUTRIENT_KEYS, slugifyNutrientName } from './nutrients';
import { SERVING, UNITS, VOLUME_UNITS, VolumeUnit, parseAmount, toBase, baseUnitsPer } from './units';

export type ImportKind = 'logs' | 'ingredients';

export interface ImportError {
  /** 1-based line number in the file (the header is line 1). */
  line: number;
  message: string;
}

export interface PlannedDoc {
  collection: 'logs' | 'ingredients' | 'nutrientDefs';
  /** Keep this id (from the file's ID column) or null for a new one. */
  id: string | null;
  /** Document fields. `timestamp` is a Date and is converted when written. */
  data: Record<string, unknown>;
}

export interface ImportPlan {
  kind: ImportKind;
  dataRows: number;
  /** Logs or ingredients to add. */
  docs: PlannedDoc[];
  /** Custom nutrients not defined yet; created alongside. */
  newNutrients: PlannedDoc[];
  duplicates: number;
  errors: ImportError[];
  /** e.g. { Meal: 10, Ingredient: 3, Weight: 5 } */
  breakdown: Record<string, number>;
}

export interface ImportContext {
  existingLogs: Log[];
  ingredients: Ingredient[];
  nutrientDefs: NutrientDef[];
}

const INGREDIENT_BASE_UNITS: Ingredient['baseUnit'][] = ['g', 'ml', 'oz', 'fl oz', 'cup', 'tbsp', 'tsp', 'piece'];
const VALID_ID = /^[A-Za-z0-9_-]{1,100}$/;

// ─── Cell helpers ──────────────────────────────────────────────────────────────

const norm = (h: string) => h.trim().toLowerCase().replace(/\s+/g, ' ');

class RowError extends Error {}

function makeGetter(header: string[]) {
  const index = new Map<string, number>();
  header.forEach((h, i) => index.set(norm(h), i));
  const has = (...names: string[]) => names.some((n) => index.has(n));
  const get = (row: string[], ...names: string[]): string => {
    for (const n of names) {
      const i = index.get(n);
      if (i !== undefined) return (row[i] ?? '').trim();
    }
    return '';
  };
  return { has, get };
}

/** "" → null; "1,200" → 1200; anything else non-numeric → error. */
function parseNum(text: string, what: string): number | null {
  if (text === '') return null;
  const t = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text) ? text.replace(/,/g, '') : text;
  const n = Number(t);
  if (!Number.isFinite(n)) throw new RowError(`${what} "${text}" isn't a number`);
  if (n < 0) throw new RowError(`${what} can't be negative`);
  return n;
}

/** "12/16/2026" or "2026-12-16", plus "7:05 PM" / "19:05" (blank time → noon). */
export function parseDateTime(dateText: string, timeText: string): Date {
  let y: number, mo: number, d: number;
  const iso = dateText.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const us = dateText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (iso) {
    [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (us) {
    [mo, d, y] = [Number(us[1]), Number(us[2]), Number(us[3])];
    if (y < 100) y += 2000;
  } else {
    throw new RowError(dateText ? `Date "${dateText}" isn't MM/DD/YYYY or YYYY-MM-DD` : 'Date is missing');
  }

  let h = 12;
  let mi = 0;
  const t = timeText.replace(/[\s\u202F\u00A0]+/g, ' ').trim();
  if (t) {
    const m = t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp])\.?[Mm]?\.?$/) ?? t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?()$/);
    if (!m) throw new RowError(`Time "${timeText}" isn't like 7:05 PM or 19:05`);
    h = Number(m[1]);
    mi = Number(m[2]);
    const ap = m[3]?.toLowerCase();
    if (ap) {
      if (h < 1 || h > 12) throw new RowError(`Time "${timeText}" isn't valid`);
      if (ap === 'p' && h !== 12) h += 12;
      if (ap === 'a' && h === 12) h = 0;
    }
    if (h > 23 || mi > 59) throw new RowError(`Time "${timeText}" isn't valid`);
  }

  const date = new Date(y, mo - 1, d, h, mi);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
    throw new RowError(`Date "${dateText}" isn't a real date`);
  }
  return date;
}

/** Normalise a unit word from a file ("cups", "Tbsp", "servings") to an app unit. */
export function normalizeUnit(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/\.$/, '');
  if (!t) return null;
  const aliases: Record<string, string> = {
    cups: 'cup', servings: SERVING, pieces: 'piece', grams: 'g', gram: 'g', ounces: 'oz', ounce: 'oz',
    tablespoon: 'tbsp', tablespoons: 'tbsp', teaspoon: 'tsp', teaspoons: 'tsp', lbs: 'lb', pounds: 'lb',
    pound: 'lb', 'fl. oz': 'fl oz', floz: 'fl oz', milliliters: 'ml', milliliter: 'ml', ml: 'ml', liters: 'l', liter: 'l',
  };
  const u = aliases[t] ?? t;
  return u === SERVING || u in UNITS ? u : null;
}

/** "3/4 cup = 28 g" → { amount, unit, grams }; blank → null. */
export function parseVolumeWeight(text: string): { amount: number; unit: VolumeUnit; grams: number } | null {
  if (!text) return null;
  const m = text.match(/^(.+?)\s*([A-Za-z. ]+?)\s*=\s*([\d.,]+)\s*g$/i);
  const amount = m ? parseAmount(m[1]) : null;
  const unit = m ? normalizeUnit(m[2]) : null;
  const grams = m ? Number(m[3].replace(',', '.')) : NaN;
  if (!m || amount === null || amount <= 0 || !unit || !(VOLUME_UNITS as readonly string[]).includes(unit) || !(grams > 0)) {
    throw new RowError(`Volume weight "${text}" should look like 3/4 cup = 28 g`);
  }
  return { amount, unit: unit as VolumeUnit, grams };
}

// ─── Custom nutrients ("Sodium (mg)=230; Caffeine (mg)=95") ────────────────────

class NutrientResolver {
  readonly created: PlannedDoc[] = [];
  private byLabel = new Map<string, string>();
  private keys = new Set<string>();

  constructor(defs: NutrientDef[]) {
    for (const d of defs) {
      this.byLabel.set(d.label.toLowerCase(), d.key);
      this.keys.add(d.key);
    }
  }

  parse(text: string): Record<string, number> {
    const out: Record<string, number> = {};
    if (!text) return out;
    for (const part of text.split(';')) {
      if (!part.trim()) continue;
      const eq = part.lastIndexOf('=');
      if (eq < 0) throw new RowError(`Other nutrients: "${part.trim()}" should look like Sodium (mg)=230`);
      const name = part.slice(0, eq).trim();
      const value = parseNum(part.slice(eq + 1).trim(), name);
      if (value === null || !name) continue;
      const m = name.match(/^(.*?)\s*\(([^)]*)\)$/);
      const label = (m ? m[1] : name).trim();
      const unit = (m ? m[2] : '').trim();
      out[this.keyFor(label, unit, name)] = value;
    }
    return out;
  }

  private keyFor(label: string, unit: string, raw: string): string {
    const known = this.byLabel.get(label.toLowerCase());
    if (known) return known;
    if (this.keys.has(raw)) return raw; // an unlabelled key from an older export
    const key = slugifyNutrientName(label);
    if ((BASE_NUTRIENT_KEYS as string[]).includes(key)) return key;
    if (!this.keys.has(key)) {
      this.keys.add(key);
      this.byLabel.set(label.toLowerCase(), key);
      this.created.push({ collection: 'nutrientDefs', id: null, data: { key, label, unit } });
    }
    return key;
  }
}

function nutritionFrom(
  get: (names: string[]) => string,
  cols: { cal: string[]; protein: string[]; carbs: string[]; fat: string[]; fiber: string[]; sugar: string[]; other: string[] },
  nutrients: NutrientResolver,
): Nutrition {
  return {
    calories: parseNum(get(cols.cal), 'Calories') ?? 0,
    protein_g: parseNum(get(cols.protein), 'Protein') ?? 0,
    carbohydrates_g: parseNum(get(cols.carbs), 'Carbs') ?? 0,
    fat_g: parseNum(get(cols.fat), 'Fat') ?? 0,
    fiber_g: parseNum(get(cols.fiber), 'Fiber') ?? 0,
    sugar_g: parseNum(get(cols.sugar), 'Sugar') ?? 0,
    ...nutrients.parse(get(cols.other)),
  };
}

// ─── Duplicate keys ────────────────────────────────────────────────────────────

const minuteOf = (ms: number) => Math.floor(ms / 60_000);
const r1 = (n: number | null | undefined) => Math.round((n ?? 0) * 10);

function logKey(type: string, ms: number, name: string, cal: number | null | undefined, lbs?: number | null): string {
  return type === 'weight'
    ? `weight|${minuteOf(ms)}|${r1(lbs)}`
    : `${type}|${minuteOf(ms)}|${name.trim().toLowerCase()}|${r1(cal)}`;
}

function existingLogKey(l: Log): string {
  const ms = l.timestamp.seconds * 1000;
  if (l.type === 'weight') return logKey('weight', ms, '', null, l.weight_lbs ?? (l.weight_kg != null ? l.weight_kg * 2.20462 : null));
  if (l.type === 'meal') return logKey('meal', ms, l.mealName ?? '', l.totalNutrition?.calories);
  return logKey(l.type, ms, l.ingredientName ?? '', l.nutrition?.calories);
}

const ingredientKey = (name: string, brand: string | null | undefined) =>
  `${name.trim().toLowerCase()}|${(brand ?? '').trim().toLowerCase()}`;

// ─── Plan ──────────────────────────────────────────────────────────────────────

export function planImport(text: string, ctx: ImportContext): ImportPlan {
  const rows = parseDelimited(text, detectDelimiter(text));
  if (rows.length === 0) throw new Error('The file is empty.');
  const [header, ...data] = rows;
  const g = makeGetter(header);

  if (g.has('base unit', 'calories per unit')) return planIngredients(header, data, ctx);
  if (g.has('type') && g.has('date')) return planLogs(header, data, ctx);
  throw new Error(
    'Unrecognised columns. Use a file exported from the Data screen: log files have Date and Type columns, ingredient files have a Base unit column.',
  );
}

function planLogs(header: string[], data: string[][], ctx: ImportContext): ImportPlan {
  const { get } = makeGetter(header);
  const nutrients = new NutrientResolver(ctx.nutrientDefs);
  const ids = new Set(ctx.existingLogs.map((l) => l.id));
  const keys = new Set(ctx.existingLogs.map(existingLogKey));
  const ingredientsByName = new Map(ctx.ingredients.map((i) => [i.name.trim().toLowerCase(), i]));
  const plan: ImportPlan = { kind: 'logs', dataRows: data.length, docs: [], newNutrients: [], duplicates: 0, errors: [], breakdown: {} };

  data.forEach((row, idx) => {
    const line = idx + 2;
    const col = (...names: string[]) => get(row, ...names);
    try {
      const typeText = col('type').toLowerCase();
      const type = typeText === 'meal' ? 'meal' : typeText === 'ingredient' ? 'ingredient' : typeText === 'weight' ? 'weight' : null;
      if (!type) throw new RowError(`Type "${col('type')}" should be Meal, Ingredient or Weight`);
      const timestamp = parseDateTime(col('date'), col('time'));
      const name = col('name');
      const notes = col('notes') || null;
      const rawId = col('id');

      let fields: Record<string, unknown>;
      let key: string;
      if (type === 'weight') {
        let lbs = parseNum(col('weight (lbs)', 'weight lbs', 'lbs'), 'Weight (lbs)');
        let kg = parseNum(col('weight (kg)', 'weight kg', 'kg'), 'Weight (kg)');
        if (lbs === null && kg === null) throw new RowError('Weight row needs Weight (lbs) or Weight (kg)');
        if (lbs === null) lbs = Math.round(kg! * 2.20462 * 10) / 10;
        if (kg === null) kg = Math.round((lbs / 2.20462) * 10) / 10;
        fields = { type, weight_lbs: lbs, weight_kg: kg };
        key = logKey('weight', timestamp.getTime(), '', null, lbs);
      } else {
        if (!name) throw new RowError('Name is missing');
        const nutrition = nutritionFrom(
          (names) => col(...names),
          {
            cal: ['calories', 'calories (kcal)', 'kcal'],
            protein: ['protein (g)', 'protein'],
            carbs: ['carbs (g)', 'carbs', 'carbohydrates (g)', 'carbohydrates'],
            fat: ['fat (g)', 'fat'],
            fiber: ['fiber (g)', 'fiber'],
            sugar: ['sugar (g)', 'sugar'],
            other: ['other nutrients'],
          },
          nutrients,
        );
        key = logKey(type, timestamp.getTime(), name, nutrition.calories);
        if (type === 'meal') {
          fields = { type, mealId: null, mealName: name, items: [], totalNutrition: nutrition };
        } else {
          fields = { type, ingredientName: name, nutrition, ...ingredientAmount(row, get, ingredientsByName.get(name.toLowerCase())) };
        }
      }

      if ((rawId && ids.has(rawId)) || keys.has(key)) {
        plan.duplicates += 1;
        return;
      }
      keys.add(key);
      const id = rawId && VALID_ID.test(rawId) ? rawId : null;
      if (id) ids.add(id);
      plan.docs.push({ collection: 'logs', id, data: { ...fields, timestamp, notes } });
      const label = type === 'meal' ? 'Meal' : type === 'ingredient' ? 'Ingredient' : 'Weight';
      plan.breakdown[label] = (plan.breakdown[label] ?? 0) + 1;
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      plan.errors.push({ line, message: e.message });
    }
  });

  plan.newNutrients = nutrients.created;
  return plan;
}

/**
 * Amount fields for an ingredient log. The ingredient is linked only when the
 * amount converts to its base unit, so later edits recalculate correctly;
 * otherwise the row's own nutrition is kept and scaled.
 */
function ingredientAmount(
  row: string[],
  get: (row: string[], ...names: string[]) => string,
  ingredient: Ingredient | undefined,
): Record<string, unknown> {
  let amount = parseNum(get(row, 'amount'), 'Amount');
  let unit = get(row, 'unit') ? normalizeUnit(get(row, 'unit')) ?? get(row, 'unit') : null;
  const baseQty = parseNum(get(row, 'base quantity'), 'Base quantity');

  // Older exports only had "Details", e.g. "1 1/2 cups".
  if (amount === null && !unit) {
    const m = get(row, 'details').match(/^(.+?)\s+([A-Za-z][A-Za-z. ]*)$/);
    if (m) {
      const a = parseAmount(m[1]);
      const u = normalizeUnit(m[2]);
      if (a !== null && u) {
        amount = a;
        unit = u;
      }
    }
  }

  if (amount === null || !unit) {
    // Unknown amount: record it as 1 serving of whatever the row says.
    return { ingredientId: null, amount: 1, unit: SERVING, quantity: 1 };
  }
  if (ingredient && (baseQty !== null || baseUnitsPer(ingredient, unit) !== null)) {
    return { ingredientId: ingredient.id, amount, unit, quantity: baseQty ?? toBase(ingredient, amount, unit) };
  }
  return { ingredientId: null, amount, unit, quantity: baseQty ?? amount };
}

function planIngredients(header: string[], data: string[][], ctx: ImportContext): ImportPlan {
  const { get } = makeGetter(header);
  const nutrients = new NutrientResolver(ctx.nutrientDefs);
  const ids = new Set(ctx.ingredients.map((i) => i.id));
  const keys = new Set(ctx.ingredients.map((i) => ingredientKey(i.name, i.brand)));
  const plan: ImportPlan = { kind: 'ingredients', dataRows: data.length, docs: [], newNutrients: [], duplicates: 0, errors: [], breakdown: {} };

  data.forEach((row, idx) => {
    const line = idx + 2;
    const col = (...names: string[]) => get(row, ...names);
    try {
      const name = col('name');
      if (!name) throw new RowError('Name is missing');
      const brand = col('brand') || null;
      const unitText = col('base unit');
      const baseUnit = (normalizeUnit(unitText) ?? unitText) as Ingredient['baseUnit'];
      if (!INGREDIENT_BASE_UNITS.includes(baseUnit)) {
        throw new RowError(`Base unit "${unitText}" should be one of ${INGREDIENT_BASE_UNITS.join(', ')}`);
      }
      const servingSize = parseNum(col('serving size'), 'Serving size');
      let gramsPerMl = parseNum(col('grams per ml', 'density (g/ml)'), 'Grams per mL');
      const volumeWeight = parseVolumeWeight(col('volume weight'));
      if (gramsPerMl === null && volumeWeight) {
        gramsPerMl = Number((volumeWeight.grams / (volumeWeight.amount * UNITS[volumeWeight.unit].factor)).toPrecision(12));
      }
      if (servingSize === 0) throw new RowError('Serving size must be more than 0');
      if (gramsPerMl === 0) throw new RowError('Grams per mL must be more than 0');
      const perUnit = nutritionFrom(
        (names) => col(...names),
        {
          cal: ['calories per unit', 'calories'],
          protein: ['protein (g) per unit', 'protein (g)'],
          carbs: ['carbs (g) per unit', 'carbs (g)'],
          fat: ['fat (g) per unit', 'fat (g)'],
          fiber: ['fiber (g) per unit', 'fiber (g)'],
          sugar: ['sugar (g) per unit', 'sugar (g)'],
          other: ['other nutrients per unit', 'other nutrients'],
        },
        nutrients,
      );

      const rawId = col('id');
      const key = ingredientKey(name, brand);
      if ((rawId && ids.has(rawId)) || keys.has(key)) {
        plan.duplicates += 1;
        return;
      }
      keys.add(key);
      const id = rawId && VALID_ID.test(rawId) ? rawId : null;
      if (id) ids.add(id);
      plan.docs.push({
        collection: 'ingredients',
        id,
        data: {
          name,
          brand,
          baseUnit,
          servingSize,
          gramsPerMl,
          volumeWeight,
          perUnit,
          labelIngredients: col('label ingredients') || null,
          imageUrl: null,
          source: col('source').toLowerCase() === 'usda' ? 'usda' : 'manual',
        },
      });
      plan.breakdown.Ingredient = (plan.breakdown.Ingredient ?? 0) + 1;
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      plan.errors.push({ line, message: e.message });
    }
  });

  plan.newNutrients = nutrients.created;
  return plan;
}
