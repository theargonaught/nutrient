import { Meal, MealLayoutItem } from '../types';

// Pure helpers for the Meals screen layout: an ordered list of meal tiles and
// folders (like an Android home screen). Persisted as one Firestore doc by
// useMealLayout; every function here returns a new array.

type Folder = Extract<MealLayoutItem, { kind: 'folder' }>;

export const newFolderId = () => `f_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Reconcile a saved layout with the current meals: drop deleted meals and
 * duplicates, dissolve folders left with < 2 meals, append meals that aren't
 * placed yet (newest templates) by name, and float favorites to the top.
 */
export function normalizeLayout(saved: MealLayoutItem[], meals: Meal[]): MealLayoutItem[] {
  const byId = new Map(meals.map((m) => [m.id, m]));
  const seen = new Set<string>();
  const out: MealLayoutItem[] = [];
  for (const item of saved) {
    if (item.kind === 'meal') {
      if (byId.has(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    } else {
      const ids = item.mealIds.filter((id) => byId.has(id) && !seen.has(id));
      ids.forEach((id) => seen.add(id));
      if (ids.length >= 2) out.push({ ...item, mealIds: ids });
      else if (ids.length === 1) out.push({ kind: 'meal', id: ids[0] });
    }
  }
  const unplaced = meals
    .filter((m) => !seen.has(m.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m): MealLayoutItem => ({ kind: 'meal', id: m.id }));
  const all = [...out, ...unplaced];
  const isFav = (i: MealLayoutItem) => i.kind === 'meal' && !!byId.get(i.id)?.favorite;
  return [...all.filter(isFav), ...all.filter((i) => !isFav(i))];
}

/** Move `sourceId` next to `targetId` (or to the end when targetId is null). */
export function moveItem(
  items: MealLayoutItem[],
  sourceId: string,
  targetId: string | null,
  side: 'before' | 'after' = 'before',
): MealLayoutItem[] {
  const source = items.find((i) => i.id === sourceId);
  if (!source || sourceId === targetId) return items;
  const rest = items.filter((i) => i.id !== sourceId);
  if (targetId === null) return [...rest, source];
  const idx = rest.findIndex((i) => i.id === targetId);
  if (idx === -1) return items;
  rest.splice(side === 'before' ? idx : idx + 1, 0, source);
  return rest;
}

/**
 * Drop meal `sourceId` onto `targetId`: onto a meal makes a new folder in
 * the target's place; onto a folder adds it to that folder.
 * Returns the new layout and the folder the meal ended up in.
 */
export function combine(
  items: MealLayoutItem[],
  sourceId: string,
  targetId: string,
): { items: MealLayoutItem[]; folderId: string | null; created: boolean } {
  const source = items.find((i) => i.id === sourceId);
  const target = items.find((i) => i.id === targetId);
  if (!source || !target || source.kind !== 'meal' || sourceId === targetId) {
    return { items, folderId: null, created: false };
  }
  if (target.kind === 'folder') {
    return {
      items: items
        .filter((i) => i.id !== sourceId)
        .map((i) => (i.id === targetId ? { ...target, mealIds: [...target.mealIds, sourceId] } : i)),
      folderId: target.id,
      created: false,
    };
  }
  const folder: Folder = { kind: 'folder', id: newFolderId(), name: 'Folder', mealIds: [targetId, sourceId] };
  return {
    items: items.filter((i) => i.id !== sourceId).map((i) => (i.id === targetId ? folder : i)),
    folderId: folder.id,
    created: true,
  };
}

/** Take a meal out of a folder; it lands right after the folder. Folders left with one meal dissolve. */
export function removeFromFolder(items: MealLayoutItem[], folderId: string, mealId: string): MealLayoutItem[] {
  const out: MealLayoutItem[] = [];
  for (const item of items) {
    if (item.kind === 'folder' && item.id === folderId) {
      const left = item.mealIds.filter((id) => id !== mealId);
      if (left.length >= 2) out.push({ ...item, mealIds: left });
      else if (left.length === 1) out.push({ kind: 'meal', id: left[0] });
      out.push({ kind: 'meal', id: mealId });
    } else {
      out.push(item);
    }
  }
  return out;
}

/** Reorder meals inside a folder. */
export function moveInFolder(
  items: MealLayoutItem[],
  folderId: string,
  sourceId: string,
  targetId: string | null,
  side: 'before' | 'after' = 'before',
): MealLayoutItem[] {
  return items.map((i) => {
    if (i.kind !== 'folder' || i.id !== folderId) return i;
    const ids = i.mealIds.filter((id) => id !== sourceId);
    if (targetId === null) ids.push(sourceId);
    else {
      const idx = ids.indexOf(targetId);
      if (idx === -1) return i;
      ids.splice(side === 'before' ? idx : idx + 1, 0, sourceId);
    }
    return { ...i, mealIds: ids };
  });
}

export function renameFolder(items: MealLayoutItem[], folderId: string, name: string): MealLayoutItem[] {
  return items.map((i) => (i.kind === 'folder' && i.id === folderId ? { ...i, name } : i));
}
