import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Meal, MealLayoutItem } from '../types';
import { normalizeLayout } from '../utils/mealLayout';
import { syncWrite } from '../utils/firestoreWrite';

const layoutRef = () => doc(db, 'settings', 'mealLayout');

/** Order and folders of the Meals screen, stored in settings/mealLayout. */
export const useMealLayout = (meals: Meal[]) => {
  const [saved, setSaved] = useState<MealLayoutItem[]>([]);

  useEffect(
    () =>
      onSnapshot(layoutRef(), (snap) => {
        setSaved(((snap.data()?.items as MealLayoutItem[] | undefined) ?? []));
      }),
    [],
  );

  const items = useMemo(() => normalizeLayout(saved, meals), [saved, meals]);

  const saveLayout = useCallback((next: MealLayoutItem[]) => {
    setSaved(next); // optimistic: snapshot listener confirms
    syncWrite(setDoc(layoutRef(), { items: next, updatedAt: Timestamp.now() }), 'Meal order');
  }, []);

  return { items, saveLayout };
};
