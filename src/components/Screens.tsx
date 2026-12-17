// Re-export all screen components from their canonical locations.
// App.tsx imports from here so the import map stays in one place.

import { lazy } from 'react';

export { HomeScreen }    from './home/HomeScreen';
export { LogScreen }     from './log/LogScreen';
export { LibraryScreen } from './LibraryScreen';
export { MealsScreen }   from './meals/MealsScreen';

// Heavier, less-used screens load on demand (separate chunks).
export const DashboardScreen = lazy(() =>
  import('./dashboard/DashboardScreen').then((m) => ({ default: m.DashboardScreen })),
);
export const DataScreen = lazy(() => import('./data/DataScreen').then((m) => ({ default: m.DataScreen })));
export const SummaryScreen = lazy(() =>
  import('./summary/SummaryScreen').then((m) => ({ default: m.SummaryScreen })),
);
export const SettingsScreen = lazy(() =>
  import('./settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
);
