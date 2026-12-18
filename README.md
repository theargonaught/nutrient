# 🥗 Nutrient

**Personal nutrition and weight tracking app**

Nutrient is a private, single-user tracker built so that logging a meal you eat often takes seconds. You add ingredients once, combine them into reusable meal templates with default amounts, then adjust amounts with sliders when you log. Nutrients and weight are tracked over time, and a printable summary covers any date range.

- **No ads, no tracking**
- **All data lives in your own Firebase project**
- **Works offline** and installs on your phone like an app
- **Nutrition data from USDA FoodData Central** (optional search when adding ingredients)

Live: https://nutrient-2026.web.app

---

## What Nutrient does

1. **Ingredients.** Add ingredients by hand or search USDA FoodData Central to pre-fill nutrition. Supports serving sizes, custom nutrients (e.g. caffeine, sodium) and a weight-of-a-volume such as `3/4 cup = 28 g`, so the same ingredient can be measured by weight or by cups, tbsp, tsp, fl oz or ml. USDA can fill that weight in, including for ingredients you've already saved.
2. **Meal templates** (the **Meals** tab). Reusable sets of ingredients with default amounts. Ingredients you only use sometimes are optional add-ins you tap on when logging. Templates show as compact cards: star favorites to keep them on top, long-press and drag to reorder, drop one card on another to make a folder, and tap **Log** to log one right away.
3. **Logging.** Log a meal template or a single ingredient. Enter amounts in any unit (g, oz, cup, tbsp, tsp, fl oz, ml, servings…), with fractions like `3/4` or a slider. Weight is logged in lbs or kg. Tap any entry to change its amounts, portion, date/time or nutrients. Deleting shows a 5-second **Undo**.
4. **Dashboard.** Configurable trackers for any nutrient, a date range picker and a weight chart.
5. **Summary.** Pick a date range to see daily averages for calories, macros and every tracked nutrient (with goals), the weight trend, days with nothing logged, and breakfast/lunch/dinner gaps. **Print / Save PDF** gives a clean printout.
6. **Data.** Export your log history (CSV or TSV) or your ingredients (CSV), and import either back in the same format. The import previews new rows, duplicates and errors before saving anything.

Startup loads the last 30 days of logs. Older history loads when you ask for it (**Load full history** on Dashboard and Data) or pick an older date range. Exports always include everything.

### Install it on your phone

- **Android (Chrome):** open the site, then menu (⋮) → **Install app**.
- **iPhone (Safari):** open the site, then **Share** → **Add to Home Screen**.

Once you've opened it online, it opens with no connection. Changes made offline are saved on the device and sync when you're back online.

Planned: barcode scanning, and building meals from recipes plus ingredients. See [HANDOFF.md](./HANDOFF.md).

---

## 🛠️ Tech stack

- **React 19** + **Vite** + **TypeScript**
- **Tailwind CSS**
- **Zustand** (state)
- **Firebase** (Auth, Firestore with offline cache, Hosting)
- A hand-written service worker (`public/sw.js`) for offline use and install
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
- **Your data stays in your own Firebase project** (and in the browser's offline cache on your own devices).
- **USDA only sees search terms.** Searching USDA sends just the text you type to `api.nal.usda.gov`; none of your logs leave Firebase.
- **No telemetry or ads.**
