import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { newDocRef, syncWrite } from '../utils/firestoreWrite';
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
  const deleteIngredient = useCallback(async (id: string, name: string) => {
    syncWrite(deleteDoc(doc(db, 'ingredients', id)), `Deleting "${name}"`);
    toast.success(`${name} deleted`);
  }, []);

  return {
    ingredients,
    isLoading,
    addIngredient,
    updateIngredient,
    deleteIngredient,
  };
};