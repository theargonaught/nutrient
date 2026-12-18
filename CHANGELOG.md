# Changelog

All notable changes to Nutrient are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project has no version numbers, so entries are dated (YYYY-MM-DD), newest first. Each date is when the change went live, or when it was committed if it was never deployed separately.

Items marked **(inferred)** were reconstructed from file dates, build backups or commit wording and not confirmed by a deploy record.

## [Unreleased]

## 2026-12-17

Deployed (commit `d5585f0`).

### Added
- **CSV import** on the Data screen: import log entries or ingredients from CSV/TSV in the same format as the exports, so an export can be imported back. A preview shows new rows, duplicates skipped and any errors by line number before anything is saved. Duplicates are matched by ID or by content (type, minute, name and calories; weight; ingredient name and brand). Import writes go through the offline cache like every other write; offline, the preview warns that duplicates were only checked against data on the device.
- **Ingredients export** (CSV) on the Data screen.
- **Cup weights, any amount:** an ingredient's weight-of-a-volume can be entered as printed on labels, e.g. 3/4 cup = 28 g or 2 tbsp = 32 g (fractions allowed). It's stored as entered (`volumeWeight`) plus the derived density, and lets you log by cups, tbsp, tsp, fl oz or ml with nutrients converted correctly.
- **Find in USDA** button next to the volume weight: search USDA and copy just the household measure onto an existing ingredient.
- Ingredients list shows each ingredient's volume weight, flags ones without it, and has a filter for them.

### Changed
- Log export keeps full precision and adds Other nutrients (custom nutrients like Sodium (mg)=230), Amount, Unit, Base quantity and ID columns. Old 14-column exports still import.
- Data screen copy no longer mentions doctors or medical software.
- USDA prefill keeps USDA's own measure (e.g. 1/2 cup = 122 g, 2 tbsp = 32 g), preferring cups, instead of converting everything to a per-cup figure.
- Ingredients CSV export/import includes a Volume weight column (e.g. 3/4 cup = 28 g).
- README and GETTING_STARTED rewritten for the current app: Ingredients, meal templates with favorites/folders/drag, editing entries, Undo, Summary page, CSV import/export, cup weights, offline use and installing on a phone, the 30-day startup window, project structure and data model.

### Fixed
- Editing a meal entry that has no ingredient breakdown (e.g. an imported one) keeps its totals instead of showing zeros.
- Saving an ingredient without touching its volume weight no longer rounds its stored density.

### Removed
- BUILD_SUMMARY.md: the original May 2026 scaffold plan, fully outdated (its history is in this changelog).

## 2026-12-16 (second deploy)

Deployed (commit `3b5093a`).

### Added
- **Favorites:** star a meal template to pin it to the top (`favorite` field on the meal doc).
- **Log button on each meal card:** jumps straight to the amounts screen for that template.
- **Reorder meal templates:** long-press and drag. The order is saved in `settings/mealLayout` and works offline.
- **Folders:** drop a card onto another to make a folder, tap the folder name to rename it, and drag a card out to remove it. A folder left with one card dissolves.
- **Edit log entries:** tap an entry in the day log to change each ingredient's amount (any unit), a portion % that scales everything, the date and time, or the nutrients directly. Nutrients follow the calculated values until you override one, with a Reset to calculated link. Weight entries can be edited too.
- **Summary page** (new nav tab): pick a date range to see daily averages for calories, macros and every tracked nutrient (with goals), the weight trend, days with nothing logged, breakfast/lunch/dinner gaps by time of day, and a day-by-day table. Print / Save PDF button gives a clean printout without the nav bar.

### Changed
- "Library" is now called "Ingredients" in the nav, headings, home screen and messages.
- **Meal templates page redesigned:** compact cards (name and calories, 2 per row on phones). Tap a card for its full nutrients and ingredients, plus Log, Edit and Delete.
- **Faster startup:** only the last 30 days of logs load at first. Dashboard and Data have a Load full history button, and picking an older dashboard range or stepping the day log back past 30 days loads it automatically. CSV export always includes the full history. Works offline.
- **Code splitting:** Dashboard, Data, Summary and Settings load on demand as separate chunks, so the first load is smaller. The build writes /asset-manifest.json and the service worker precaches every chunk from it, so these screens still open offline even if they were never visited online.
- **Undo instead of confirm:** deleting a log entry, meal, ingredient or tracker no longer asks for confirmation: it's removed right away with a 5-second "Removed. Undo" toast. Undo restores the same documents (a meal comes back with its ingredients and its place in the layout). Works offline.

### Fixed
- Nutrient and amount fields accept any decimal (e.g. 0.05); the browser no longer rejects values off a fixed step.
- USDA imports keep full precision. Values per 100 g were rounded to whole numbers before conversion, so 0.5 mg became 0. Logged item nutrition and the per-unit/per-serving toggle no longer round to 2 or 4 decimal places.

## 2026-12-16

Deployed (commit `f7c6d47`).

### Added
- **Offline mode:** Firestore's on-device cache is on, so data loads with no connection and changes made offline are saved on the device and synced on reconnect.
- **Installable app:** a web manifest, a leaf app icon (192/512, maskable, Apple touch icon) and a service worker (`public/sw.js`) that caches the app so it opens offline. It always checks for a fresh `index.html` when online, so new deploys show up on the next load.
- A banner that appears while you're offline.
- `syncWrite` / `newDocRef` helpers (`src/utils/firestoreWrite.ts`).

### Changed
- All Firestore writes apply locally and sync in the background instead of waiting for the server, so Save and Log buttons no longer hang offline. A failed sync shows an error toast.
- Hosting headers: `/sw.js` is never cached, and `/assets/**` (content-hashed) are cached for a year.
- USDA search shows a clear "you're offline" message instead of a generic failure.

### Fixed
- Default dashboard trackers are only created once the server confirms there are none. Before, an empty offline cache on a new device could have created duplicates.
- The favicon pointed at a missing `/vite.svg`.

### Removed
- Unused Vite template files `public/favicon.svg` and `public/icons.svg`.

## 2026-12-15

Deployed (commit `1e32a91`).

### Added
- `CHANGELOG.md`, `HANDOFF.md` and `CLAUDE.md` to keep a running record of the project and hand work between sessions.

### Changed
- README rewritten to describe the current app, including USDA FoodData Central as a data source.
- GETTING_STARTED rewritten for the current setup (USDA key, no public sign-up, deploy command).
- BUILD_SUMMARY marked as a historical document.

### Removed
- **AI label scanner,** which was never built beyond its cost-warning popup. Removed the `ApiWarningModal` and its `hasSeenApiWarning` store flag, the `LabelScanResult` type, the `ai_scan` ingredient source, `VITE_ANTHROPIC_API_KEY` from `.env.example`, `api.anthropic.com` from the CSP `connect-src`, and the `@anthropic-ai/sdk` dependency.
- Links to the missing `NUTRIENT_SPEC.md` and `FIREBASE_SETUP.md`.

## 2026-12-13

Deployed to https://nutrient-2026.web.app (commit `ffffcc3`).

### Added
- **Any measuring unit for an ingredient:** g, oz, lb, kg, ml, l, tsp, tbsp, fl oz, cup, piece and serving, converted to the ingredient's base unit (`src/utils/units.ts`).
- **Weight ↔ volume conversion:** an optional "1 cup weighs X g" field on ingredients, stored as `gramsPerMl`. It lets you log e.g. 300 g of milk or 3/4 cup of cereal.
- **Automatic weights from USDA:** picking a USDA food fills in the weight of a cup from the label's household serving (branded foods) or from USDA portion data (generic foods).
- **`AmountControl`:** an amount box that accepts fractions (`3/4`, `1 1/2`, `½`), a unit picker and a slider. Used in the meal editor and both logging flows.
- **Optional add-ins on meal cards:** unchecked ingredients show as one-tap "+ Sugar" buttons when logging.
- **Adding ingredients while logging a meal:** any library ingredient can be added on the spot, with an option to save it to the card as an add-in (`IngredientPicker`).
- `oz` as a base unit for ingredients.

### Changed
- Logs store the unit you measured in plus an `amount`. The day log, meal cards and CSV export show "3/4 cup" instead of the raw base-unit quantity.
- Logging a single ingredient uses an amount and unit instead of "% of serving".

## 2026-08-19

Deployed (Firebase Hosting release time 2026-08-19 08:41). The code was committed later, on 2026-12-11, as `ab28aab`.

### Added
- **USDA FoodData Central search** when adding ingredients (`VITE_USDA_API_KEY`; CSP allows `api.nal.usda.gov`).
- **Dashboard date range picker** driving the tracker cards and weight chart.
- **`AddIngredientModal`:** create an ingredient without leaving the meal or log flow.
- **`DecimalInput`:** number entry that doesn't clobber partial input like "0.".

### Changed
- The add and edit ingredient forms share `IngredientFormFields` and `utils/ingredientForm.ts`.
- Updates to the meal and logging flows (`LogMealFlow`, `MealForm`, `useMeals`, `useTrackers`) **(inferred: the details weren't recorded)**.

## 2026-07-31

Committed `a6db587` → `84ac0d5`. Deployed the same day **(inferred)**: the commit messages describe deploys failing and being fixed.

### Added
- **Custom nutrients on ingredients** (e.g. caffeine), stored in a shared `NutrientDef` registry and selectable as dashboard tracker metrics.
- Hosting security headers in `firebase.json` (CSP, HSTS and others).
- `storage.rules`, locked to the owner's account. It is not deployed (see Removed).
- Dashboard, log, meals, data/export and settings screens committed. They were already live on 2026-06-04 **(inferred)**.

### Changed
- Renamed the app from "Nourish" to "Nutrient" across the UI, docs and package metadata.
- `firestore.rules` locked to the single owner account.
- CSP `script-src` allows `'unsafe-inline'` plus google.com/gstatic.com, which Firebase Auth's built-in reCAPTCHA needs.

### Fixed
- Strict CSP violation from Vite's inline module-preload script (`modulePreload` disabled).

### Removed
- Hardcoded demo credentials and public sign-up from the login screen.
- The Storage deploy target from `firebase.json`, because Firebase Storage isn't provisioned on the project and the deploy was failing.

## 2026-06-04

Live deploy, as "Nourish" **(inferred)** from `backups/dist-live-2026-06-04`. The backup bundle's title is "Nourish", and it contains meal templates, the log, the dashboard with trackers, the ingredient library and weight logging.

### Added
- Meal templates, meal and ingredient logging, weight logging, a dashboard with configurable trackers and a weight chart, and CSV/TSV export **(inferred)**.

## 2026-05-26

Initial commit (`a2607c6`, `fe15ac8`).

### Added
- React + Vite + Tailwind + Zustand + Firebase scaffold.
- Email/password sign-in with Firebase Auth.
- Ingredient library: add, edit and delete ingredients with per-unit nutrition (`useIngredients`).
- A one-time cost warning modal for the planned AI label scanner. The scanner itself was never built.
- A 7-tab navigation bar and placeholder screens.
