# 🥗 Nutrient

**Personal nutrition and weight tracking app**

Nutrient is a private, single-user tracker built so that logging a meal you eat often takes seconds. You build ingredient cards once, combine them into reusable meal cards with default portions, then adjust amounts with sliders when you log. Nutrients and weight are tracked over time, and the timestamped logs can be exported to share with a physician.

- **No ads, no tracking**
- **All data lives in your own Firebase project**
- **Nutrition data from USDA FoodData Central** (optional search when adding ingredients)

Live: https://nutrient-2026.web.app

---

## What Nutrient does

1. **Ingredient library.** Add ingredients by hand or search USDA FoodData Central to pre-fill nutrition. Supports serving sizes, custom nutrients (e.g. caffeine) and an optional cup weight so you can measure the same ingredient by weight or volume.
2. **Meal cards.** Reusable templates of ingredients with default amounts. Ingredients you only use sometimes (sugar, decaf vs. regular…) are optional add-ins you tap on when logging.
3. **Logging.** Log a meal card or a single ingredient. Enter amounts in any unit (g, oz, cup, tbsp, tsp, fl oz, ml, servings…), with fractions like `3/4` or a slider. Weight logging is in lbs or kg.
4. **Dashboard.** Configurable trackers for any nutrient, a date range picker and a weight chart.
5. **Data export.** CSV/TSV export of your logs.

Planned: offline mode and installing it as an app, CSV import, and barcode scanning. See [HANDOFF.md](./HANDOFF.md).

---

## 🛠️ Tech stack

- **React 19** + **Vite** + **TypeScript**
- **Tailwind CSS**
- **Zustand** (state)
- **Firebase** (Auth, Firestore, Hosting)
- **USDA FoodData Central API** (ingredient search)

---

## 🚀 Getting started

```bash
npm install
cp .env.example .env   # add your Firebase config and USDA API key
npm run dev            # http://localhost:5173
```

Full setup: [GETTING_STARTED.md](./GETTING_STARTED.md). Current state, gotchas and deploy steps: [HANDOFF.md](./HANDOFF.md). History: [CHANGELOG.md](./CHANGELOG.md).

---

## 🔐 Privacy & security

- **Single user.** Firestore rules only allow the owner's account.
- **Your data stays in your own Firebase project.**
- **USDA only sees search terms.** Searching USDA sends just the text you type to `api.nal.usda.gov`; none of your logs leave Firebase.
- **No telemetry or ads.**
