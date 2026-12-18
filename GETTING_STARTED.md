# Nutrient — Getting Started

Nutrient is a single-user nutrition and weight tracker built with React, Vite, TypeScript and Firebase, with optional USDA FoodData Central search for ingredients. It works offline and installs as an app. For the current state of the project, see [HANDOFF.md](./HANDOFF.md).

**⚠️ This app stores personal health data and is designed for one user only.**

---

## Prerequisites

- Node.js 20+ and npm
- A Firebase project with **Authentication (Email/Password)**, **Firestore** and **Hosting** enabled. The live app uses project `nutrient-2026`.
- A free USDA FoodData Central API key from https://fdc.nal.usda.gov/api-key-signup.html. Optional: without it, USDA search and "Find in USDA" show an error, and manual entry still works.

---

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```
VITE_USDA_API_KEY=your-usda-api-key
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123def456
```

Never commit `.env`; it's already in `.gitignore`.

**Sign-in:** there's no public sign-up. Create the user in Firebase Console → Authentication, and make sure its email matches the one in `firestore.rules`, or every read and write will be denied.

---

## Run, build, deploy

```bash
npm run dev       # http://localhost:5173 (no service worker in dev)
npm run build     # type-check + production build to dist/
npm run preview   # serve dist/ locally, with the service worker
npx firebase deploy --only hosting --project nutrient-2026
```

`.firebaserc` is gitignored, so always pass `--project`. To confirm a deploy went live, compare the `assets/index-*.js` name in the live page with the one in `dist/assets/`. More deploy notes and gotchas are in [HANDOFF.md](./HANDOFF.md#known-issues-and-gotchas).

---

## Project structure

```
src/
├── components/
│   ├── home/        Home screen
│   ├── log/         Day log; meal, ingredient and weight logging; edit-entry sheet
│   ├── meals/       Meal template cards, folders, drag-to-reorder, template editor
│   ├── dashboard/   Trackers, date range picker, weight chart
│   ├── summary/     Summary page (date-range report, print / PDF)
│   ├── data/        CSV/TSV export and import
│   ├── settings/    Preferences
│   ├── LibraryScreen.tsx      Ingredients tab
│   ├── IngredientFormFields.tsx, VolumeWeightField.tsx, AddIngredient*, EditIngredientForm.tsx
│   ├── AmountControl.tsx      Amount + unit + slider input
│   ├── UsdaFoodSearch.tsx
│   └── Screens.tsx            Screen exports; Dashboard, Data, Summary, Settings are lazy-loaded
├── hooks/           Firestore-backed data (useIngredients, useMeals, useMealLayout, useLog, useTrackers…)
│                    and useTileDrag (long-press drag)
├── services/usda.ts USDA FoodData Central client (search, nutrients, household measures)
├── utils/
│   ├── units.ts             All unit conversion (weight, volume, servings)
│   ├── firestoreWrite.ts    syncWrite / newDocRef: offline-safe writes
│   ├── exportData.ts, importData.ts, importCommit.ts, csv.ts   Export and import
│   ├── summary.ts           Summary page calculations
│   ├── mealLayout.ts        Template order and folders
│   └── undoDelete.tsx       Delete with an Undo toast
├── stores/appStore.ts       UI state (Zustand)
├── types/index.ts           Data model
└── config/firebase.ts       Firebase setup, including the offline cache
public/
├── sw.js                    Service worker (offline app shell)
└── manifest.webmanifest     Install metadata and icons
```

---

## Data model

Firestore collections:

- `ingredients`: nutrition per one `baseUnit`, optional `servingSize`, and an optional weight-of-a-volume (`volumeWeight`, e.g. 3/4 cup = 28 g, plus the derived `gramsPerMl`).
- `meals` + `variables`: meal templates. Each `variables` doc is one ingredient row with its default amount.
- `logs`: meal, ingredient and weight entries. Amounts are stored in the ingredient's base unit (`quantity`) plus the unit and amount you entered.
- `trackers`, `nutrientDefs`: dashboard trackers and custom nutrient definitions.
- `settings/mealLayout`: the order of meal template cards and folders.

---

## Offline

- Firestore's persistent cache keeps data on the device. Every write goes through `syncWrite`, so it applies locally at once and syncs in the background. Never `await` a Firestore write in UI code, or it will hang while offline.
- `public/sw.js` caches the app itself and is registered in production builds only. Page loads check the network first, so a new deploy appears on the next load while online. The build writes `asset-manifest.json` so the service worker can precache the lazy-loaded screens too.

---

## Data flow

- **Firestore:** everything above.
- **Firebase Auth:** sign-in.
- **USDA FoodData Central:** receives only the search text you type when looking up an ingredient or its household measure.

---

## Troubleshooting

- **"Firebase configuration missing":** `.env` is missing or incomplete; compare it with `.env.example`.
- **Can sign in but nothing loads:** the signed-in email doesn't match `firestore.rules`.
- **USDA search fails in production but works locally:** a new API host needs adding to the CSP `connect-src` in `firebase.json`.
- **Old version after a deploy:** reload once while online. If that doesn't help, check DevTools → Application → Service workers.
- **Older entries missing from a screen:** only the last 30 days load at startup; use **Load full history** on Dashboard or Data.
