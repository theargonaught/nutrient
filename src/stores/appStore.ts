import { create } from 'zustand';
import { User } from 'firebase/auth';
import { Log, Ingredient, Meal, Variable, Tracker } from '../types';

export interface AppStore {
  // Auth
  user: User | null;
  setUser: (user: User | null) => void;
  isAuthenticated: boolean;

  // UI State
  activeTab: 'home' | 'log' | 'dashboard' | 'library' | 'meals' | 'data' | 'summary' | 'settings';
  setActiveTab: (tab: AppStore['activeTab']) => void;

  /** Logs load only the recent window at startup; true once the full history is requested. */
  logHistoryFull: boolean;
  setLogHistoryFull: (full: boolean) => void;

  /** Set by a meal card's Log button; LogScreen opens that meal straight away. */
  pendingLogMealId: string | null;
  setPendingLogMealId: (id: string | null) => void;

  // Loading states
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;

  // Data
  ingredients: Ingredient[];
  setIngredients: (ingredients: Ingredient[]) => void;

  meals: Meal[];
  setMeals: (meals: Meal[]) => void;

  variables: Variable[];
  setVariables: (variables: Variable[]) => void;

  logs: Log[];
  setLogs: (logs: Log[]) => void;

  trackers: Tracker[];
  setTrackers: (trackers: Tracker[]) => void;

  // Preferences
  weightUnit: 'lbs' | 'kg';
  setWeightUnit: (unit: 'lbs' | 'kg') => void;
}

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  setUser: (user) => set({ user, isAuthenticated: user !== null }),
  isAuthenticated: false,

  activeTab: 'home',
  setActiveTab: (activeTab) => set({ activeTab }),

  logHistoryFull: false,
  setLogHistoryFull: (logHistoryFull) => set({ logHistoryFull }),

  pendingLogMealId: null,
  setPendingLogMealId: (pendingLogMealId) => set({ pendingLogMealId }),

  isLoading: false,
  setIsLoading: (isLoading) => set({ isLoading }),

  ingredients: [],
  setIngredients: (ingredients) => set({ ingredients }),

  meals: [],
  setMeals: (meals) => set({ meals }),

  variables: [],
  setVariables: (variables) => set({ variables }),

  logs: [],
  setLogs: (logs) => set({ logs }),

  trackers: [],
  setTrackers: (trackers) => set({ trackers }),

  weightUnit: (localStorage.getItem('weightUnit') as 'lbs' | 'kg') || 'lbs',
  setWeightUnit: (weightUnit) => {
    localStorage.setItem('weightUnit', weightUnit);
    set({ weightUnit });
  },
}));
