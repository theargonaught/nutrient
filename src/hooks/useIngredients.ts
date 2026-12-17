import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  setDoc,
  updateDoc,
  doc,
  query,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from '../utils/firestoreWrite';
import { removeWithUndo } from '../utils/undoDelete';
import { Ingredient } from '../types';
import toast from 'react-hot-toast';

export const useIngredients = () => {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Subscribe to ingredients in real-time
  useEffect(() => {
    const q = query(collection(db, 'ingredients'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ingredientsList = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Ingredient[];
      
      // Sort by name
      ingredientsList.sort((a, b) => a.name.localeCompare(b.name));
      setIngredients(ingredientsList);
      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  // Add ingredient
  const addIngredient = useCallback(
    async (ingredientData: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = Timestamp.now();
      const docRef = newDocRef('ingredients');
      syncWrite(
        setDoc(docRef, { ...ingredientData, createdAt: now, updatedAt: now }),
        `"${ingredientData.name}"`,
      );
      toast.success(`${ingredientData.name} added!`);
      return docRef.id;
    },
    []
  );

  // Update ingredient
  const updateIngredient = useCallback(
    async (id: string, updates: Partial<Ingredient>) => {
      syncWrite(
        updateDoc(doc(db, 'ingredients', id), { ...updates, updatedAt: Timestamp.now() }),
        'Ingredient update',
      );
      toast.success('Ingredient updated!');
    },
    []
  );

  // Delete ingredient
  /** Deletes right away; a 5-second toast offers Undo. */
  const deleteIngredient = useCallback((ingredient: Ingredient) => {
    removeWithUndo([{ collection: 'ingredients', item: ingredient }], `"${ingredient.name}"`);
  }, []);

  return {
    ingredients,
    isLoading,
    addIngredient,
    updateIngredient,
    deleteIngredient,
  };
};