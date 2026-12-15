# Nutrient — Getting Started

Nutrient is a single-user nutrition and weight tracker built with React, Vite, TypeScript and Firebase, with optional USDA FoodData Central search for ingredients. For the current state of the project, see [HANDOFF.md](./HANDOFF.md).

**⚠️ This app stores personal health data and is designed for one user only.**

---

## Prerequisites

- Node.js 20+ and npm
- A Firebase project with **Authentication (Email/Password)**, **Firestore** and **Hosting** enabled. The live app uses project `nutrient-2026`.
- A free USDA FoodData Central API key from https://fdc.nal.usda.gov/api-key-signup.html. Optional: without it, USDA search shows an error and manual entry still works.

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
npm run dev       # http://localhost:5173
npm run build     # type-check + production build to dist/
npx firebase deploy --only hosting --project nutrient-2026
```

`.firebaserc` is gitignored, so always pass `--project`. More deploy notes and gotchas are in [HANDOFF.md](./HANDOFF.md#known-issues-and-gotchas).

---

## Project structure

```
src/
├── components/
│   ├── dashboard/   Trackers, date range picker, weight chart
│   ├── log/         Day log; meal, ingredient and weight logging flows
│   ├── meals/       Meal cards and the meal card editor
│   ├── data/        CSV/TSV export
│   ├── settings/    Preferences
│   ├── AmountControl.tsx      Amount + unit + slider input
│   ├── IngredientFormFields.tsx, AddIngredient*, EditIngredientForm.tsx
│   └── UsdaFoodSearch.tsx
├── hooks/           Firestore-backed data (useIngredients, useMeals, useLog, useTrackers…)
├── services/usda.ts USDA FoodData Central client
├── utils/units.ts   All unit conversion (weight, volume, servings)
├── types/index.ts   Data model
└── config/firebase.ts
```

---

## Data flow

- **Firestore:** ingredients, meal cards (`meals` + `variables`), logs, trackers, custom nutrient definitions.
- **Firebase Auth:** sign-in.
- **USDA FoodData Central:** receives only the search text you type when looking up an ingredient.

---

## Troubleshooting

- **"Firebase configuration missing":** `.env` is missing or incomplete; compare it with `.env.example`.
- **Can sign in but nothing loads:** the signed-in email doesn't match `firestore.rules`.
- **USDA search fails in production but works locally:** a new API host needs adding to the CSP `connect-src` in `firebase.json`.
- **Don't see changes after a deploy:** `index.html` is cached for up to an hour, so hard-refresh.
