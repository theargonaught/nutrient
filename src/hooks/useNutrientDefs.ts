import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  setDoc,
  query,
  onSnapshot,
  Timestamp as FsTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from '../utils/firestoreWrite';
import { NutrientDef } from '../types';
import { slugifyNutrientName } from '../utils/nutrients';

/**
 * Registry of user-defined nutrients (e.g. "Sodium" / "mg"). Ingredient
 * forms create/reuse entries here so the same custom nutrient always maps
 * to the same Nutrition key, and the tracker metric picker can list them
 * with a proper label + unit.
 */
export const useNutrientDefs = () => {
  const [nutrientDefs, setNutrientDefs] = useState<NutrientDef[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'nutrientDefs'));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as NutrientDef[];
      list.sort((a, b) => a.label.localeCompare(b.label));
      setNutrientDefs(list);
      setIsLoading(false);
    });
    return unsub;
  }, []);

  /**
   * Resolve a nutrient by display name, creating a new definition if one
   * doesn't already exist for that slug. Returns the (existing or new) def.
   */
  const resolveNutrientDef = useCallback(
    async (label: string, unit: string): Promise<NutrientDef> => {
      const key = slugifyNutrientName(label);
      const existing = nutrientDefs.find((d) => d.key === key);
      if (existing) return existing;

      const now = FsTimestamp.now();
      const docRef = newDocRef('nutrientDefs');
      syncWrite(
        setDoc(docRef, { key, label: label.trim(), unit: unit.trim(), createdAt: now }),
        `Nutrient "${label.trim()}"`,
      );
      return { id: docRef.id, key, label: label.trim(), unit: unit.trim(), createdAt: now };
    },
    [nutrientDefs],
  );

  return { nutrientDefs, isLoading, resolveNutrientDef };
};
