# Nutrient — Handoff

Read this first. It's the running record of where the project stands. Update it at the end of every session; see `CLAUDE.md`. Finished changes are listed in [CHANGELOG.md](./CHANGELOG.md).

_Last updated: 2026-12-17_

## Project goal

Nutrient is a private, single-user nutrition and weight tracker for Nate. You build **ingredient cards**, combine them into **recipes**, and build **meals** from recipes and ingredients with default portions that can be overridden with sliders when logging. Nutrients and weight are tracked over time.

**Done =** logging a repeat meal takes seconds.

**Long-term idea:** merge with Nate's habit tracker app.

## Current state

**Live:** https://nutrient-2026.web.app (Firebase Hosting, project `nutrient-2026`). Last deploy 2026-12-17, commit `d5585f0` (CSV import, cup weights, docs refresh). Before that, 2026-12-16 `3b5093a` (decimals, Ingredients rename, meal page redesign, editing logs, faster loading, Summary, code splitting, undo).

**What works:**
- Sign-in with email and password, locked to one account. The account's email is set in `firestore.rules`.
- **Ingredients (formerly "Library"):** manual entry, USDA FoodData Central search, custom nutrients, serving size, and an optional weight-of-a-volume entered as on labels ("3/4 cup = 28 g"), so the same ingredient can be measured by weight or by cups/tbsp/tsp/fl oz/ml. "Find in USDA" fills it in on existing ingredients, and the list flags (and can filter to) ingredients without one.
- **Meal templates (the UI still calls them "meals"):** ingredients with default amounts. Unchecked ingredients are optional add-ins. Compact 2-per-row cards with a star (favorites first), a Log button, long-press drag to reorder, and Android-style folders (drop one card on another).
- **Logging:** meals and single ingredients, entered in any unit with fractions or a slider. Add-ins are one tap, and ingredients can be added on the fly while logging a meal. Weight logging is in lbs or kg. Tap an entry to edit its amounts, portion, date/time or nutrients. Deletes are instant with a 5-second Undo.
- **Dashboard:** configurable trackers (built-in and custom nutrients), a date range picker and a weight chart.
- **Summary:** date-range report with daily averages, weight trend and logging gaps; prints / saves to PDF.
- **Data:** CSV/TSV export of logs (always the full history), CSV export of ingredients, and import of either (preview with new/duplicate/error counts, dedupe, offline-safe).
- **Startup** loads only the last 30 days of logs; older history loads on demand.
- **Offline:** the app opens with no connection, data is cached on the device, and changes sync on reconnect. It's installable as an app. Nate confirmed it works on his phone (2026-12-16).

**Gap to the goal:** the current meal templates are really recipes (ingredients only). There's no "recipe" naming yet, and a meal can't be built from recipes plus ingredients.

**Not built:** barcode scanning.

## In progress

Nothing in progress. Everything through 2026-12-17 is deployed. New features were tested in a local harness with mocked data, not signed in. Nate to check on his phone:
- From 2026-12-16: Meals page (drag, folders, star, Log button), tap a log entry to edit it, delete then Undo, Summary → Print / Save PDF, "Load full history".
- From 2026-12-17: Data → export ingredients and log CSV, then import the same files back (should report all duplicates, 0 new). Ingredients → edit one, set "3/4 cup = 28 g" or use "Find in USDA", then log it by cups/tbsp.

## Next up

Nate's list is done:

1. ~~**Offline mode.**~~ Done; Nate confirmed on his phone 2026-12-16.
2. ~~**CSV import.**~~ Done 2026-12-17.
3. ~~**Docs refresh.**~~ Done again 2026-12-17: README and GETTING_STARTED rewritten for the current app; BUILD_SUMMARY deleted.
4. ~~**Cup weights (feature).**~~ Done 2026-12-17. What's left is data entry in the app: Ingredients → tick "Only show ingredients without a cup/volume weight", then Edit → "Find in USDA" or type the label's measure. Also re-save older meal cards so their amounts show in friendly units.

**Later / nice-to-have:**
- Barcode scan that looks up USDA branded foods.

**Goal work, not yet scheduled:**
- Rename "meal" → "recipe" in the UI, then add meals built from recipes plus ingredients, with default portions and slider overrides.
- TODO: ask Nate — what's next now the list is done: barcode scanning, the recipes → meals goal work, or something else?

## Open questions / decisions needed

- TODO: ask Nate — **Recipes → meals data model.** When a meal includes a recipe, should logging it let you adjust the recipe's individual ingredients, or only the recipe's overall portion?
- TODO: ask Nate — **Habit tracker merge.** Which app is it, and does it also use Firebase? This affects whether to keep data shapes compatible.

**Decided 2026-12-17:**
- Summary meal-time windows confirmed: breakfast 4–11am, lunch 11am–4pm, dinner after 4pm.

**Decided 2026-12-15:**
- AI label scanner removed entirely (code, cost popup, env var, CSP, SDK).
- USDA as a data source is fine; README updated to say so.
- Dead links to `NUTRIENT_SPEC.md` / `FIREBASE_SETUP.md` removed.
- Keep committing straight to `main`.

## Known issues and gotchas

- **Pushing.** It works over HTTPS via Git Credential Manager. The SSH key isn't registered with GitHub. A stale `core.sshCommand` from a sandboxed session was removed from `.git/config` on 2026-12-11.
- **`.firebaserc` is gitignored.** Always pass `--project nutrient-2026` to the Firebase CLI.
- **Firebase Storage isn't provisioned.** `storage.rules` exists but is intentionally left out of `firebase.json`; adding it back breaks deploys until Storage is enabled. Nothing needs Storage now that the scanner is gone.
- **CSP lives in `firebase.json`.** Any new external API must be added to `connect-src` or the browser blocks it in production only (dev isn't affected). The service worker and manifest are same-origin, so they're covered by the existing `'self'` rules.
- **Service worker (`public/sw.js`, production builds only).** Page loads are network-first with revalidation, so deploys appear on the next load while online. Bump `VERSION` in `sw.js` only when the caching logic changes. When debugging stale-code problems, check DevTools → Application → Service workers. It isn't registered in `npm run dev`.
- **Writes don't wait for the server.** Use `syncWrite(...)` / `newDocRef(...)` from `src/utils/firestoreWrite.ts` for new writes, and never `await` a Firestore write in UI code, or it hangs offline. Server-side failures (e.g. rules) only appear later, as an error toast.
- **Offline cache vs "empty" data.** A snapshot can come from an empty offline cache. Before acting on "there's no data" (like seeding defaults), check `snap.metadata.fromCache` (see `useTrackers.serverConfirmed`).
- **Browser testing on Windows.** Headless Chrome service workers silently fail to register if the `--user-data-dir` path is long (260-character path limit). Put test profiles in a short temp path.
- **Weight ↔ volume needs data.** Units only convert between weight and volume if the ingredient has the "1 cup weighs" value. Otherwise the unit picker only offers same-kind units.
- **Logs before 2026-12-13** have no `amount` field. Their `quantity` is in the ingredient's base unit, and the display code handles both.
- **Internal names.** Meal templates are stored in Firestore as `meals` plus `variables` (one per ingredient row). A UI rename to "recipe" doesn't need to rename the collections.
- **Lint.** `npm run lint` reports 2 errors that predate the recent work: `AuthScreen.tsx` uses `any`, and `NavBar.tsx` has an unused `error` variable.
- **Bundle size.** The main chunk is ~760 kB (mostly Firebase), so the build warns about a chunk over 500 kB. Dashboard, Data, Summary and Settings are lazy chunks (`React.lazy` in `src/components/Screens.tsx`).
- **Lazy chunks and offline.** The `assetManifest` plugin in `vite.config.ts` writes `dist/asset-manifest.json` listing every `/assets/*` file. `sw.js` precaches all of them and prunes only what's in neither that list nor `index.html`. If the list can't be fetched (Hosting's `**` rewrite returns `index.html`, which fails JSON parsing), it skips pruning. Don't remove the plugin, or lazy screens break offline.
- **Recent-window logs.** `useLog` subscribes only to logs from the last 30 days (`RECENT_DAYS`, `where('timestamp','>=',...)`) until `loadFullHistory()` sets `logHistoryFull` in the app store. Anything needing all logs must call `loadFullHistory()` (Dashboard, Summary and LogScreen do this when their range goes older) or use `fetchAllLogs()` (CSV export).
- **Meal layout.** Card order and folders live in one doc, `settings/mealLayout` (`items: MealLayoutItem[]`). `normalizeLayout` (`src/utils/mealLayout.ts`) reconciles it with the actual meals: it drops deleted ones, appends new ones and floats favorites. Drag is custom (`src/hooks/useTileDrag.ts`, pointer events plus long-press), with no library.
- **Undo deletes.** `removeWithUndo` (`src/utils/undoDelete.tsx`) deletes at once and restores the same docs under the same ids on Undo. Hooks' delete functions now take the whole object (log/meal/ingredient/tracker), not an id.
- **Import/export format.** `src/utils/exportData.ts` (columns) and `src/utils/importData.ts` (reads by header name) must stay in sync. The import also accepts the old 14-column log export. Imported meal logs have totals but `items: []`; the edit sheet handles that. The planner is pure (no Firestore) so it can be unit-tested; `importCommit.ts` does the batched writes.
- **Volume weight.** `gramsPerMl` is what conversion uses; `volumeWeight` ({amount, unit, grams}) is only the reference as entered, for display. Older ingredients have only `gramsPerMl` and show as "1 cup = X g". The edit form keeps both untouched unless the fields change.
- **`vite.config.js`** is an untracked compile output of `vite.config.ts` from `tsc -b`, and Vite reads it first. It's regenerated on every `npm run build`, so edit only the `.ts`.
- **UI testing without login.** Claude tests components in a throwaway Vite harness in the session scratchpad. It aliases the data hooks and `config/firebase` to mocks and drives the page with puppeteer-core (touch events at phone size). It isn't committed; rebuild it if needed.
- **No automated tests.** UI changes can't be clicked through by Claude without the owner's login, so verify by hand after deploys.

## How to run, build, and deploy

See [GETTING_STARTED.md](./GETTING_STARTED.md). In short:

```bash
npm run dev
npm run build
npx firebase deploy --only hosting --project nutrient-2026
```

To confirm a deploy, compare the `assets/index-*.js` name in the live page with the one in `dist/assets/`.

## Session log

### 2026-12-17
- **Done:** deleted the leftover test browser profiles in %TEMP%. Recorded Nate's confirmation of the Summary meal-time windows. Built and deployed, one commit each:
  1. CSV import/export round trip for logs and ingredients, with preview, dedupe and offline-safe writes (`a32b494`).
  2. Cup weights: any volume reference, USDA lookup for existing ingredients, list indicator (`cbe3642`).
  3. Docs refresh; BUILD_SUMMARY deleted (`d5585f0`).
  Also removed "doctor"/"medical software" wording from the Data screen. Unit tests (import round trip, old format, errors, dedupe, volume weights, USDA portion picking) and harness UI tests passed. Live check: bundle hash matches, all chunks precached, works offline.
- **Decided:** duplicates are matched by ID or by content (type + minute + name + calories; weight value; ingredient name + brand). Imported meals keep totals without the per-ingredient breakdown. USDA prefill keeps USDA's own measure, preferring cups.
- **Left off:** Nate to test on his phone (see In progress) and say what's next (TODO in Next up).

### 2026-12-16 (evening)
- **Done:** Nate confirmed offline works on his phone. Built and deployed his 8-item list, one commit each:
  1. Any-decimal inputs and full-precision USDA values (`21fdc44`).
  2. "Library" → "Ingredients" (`458b837`).
  3. Meal page redesign with favorites, Log button, drag reorder and folders (`42be9c6`).
  4. Editing log entries (`99d2bff`).
  5. 30-day initial log load with full history on demand (`7734b6f`).
  6. Summary page with print/PDF (`788807f`).
  7. Lazy-loaded screens, with the service worker precaching all chunks (`259e28f`).
  8. Undo toasts instead of confirm() (`3b5093a`).
  Verified live: the bundle hash matches, all chunks are precached, a lazy chunk loads offline and the app reloads offline.
- **Decided:** Summary "meals with nothing logged" uses time-of-day slots (breakfast 4–11am, lunch 11am–4pm, dinner after 4pm), since templates no longer have fixed categories. Daily averages are over days with food logged; empty days are listed separately.
- **Left off:** Nate to click through the new features signed in (see In progress). Next: CSV import.

### 2026-12-16
- **Done:** deployed offline mode (`f7c6d47`). Verified on the live site: `sw.js` is served no-cache, `/assets/**` are immutable, the service worker controls the page, the app is installable with no CSP or console errors, and it loads offline.
- **Left off:** Nate to test signed-in offline logging on his phone. Next: CSV import.

### 2026-12-15 (c)
- **Done:** deployed the scanner removal (`1e32a91`). Built offline mode: Firestore persistent cache (multi-tab), every write made non-blocking via `syncWrite`, a hand-written service worker, a manifest and new leaf icons, an offline banner, and an offline message for USDA search. Fixed a possible duplicate-tracker seed from an empty offline cache. Tested in headless Chrome against the production build: installable with no manifest errors, assets cached, and the app loads with the server down and the browser offline.
- **Decided:** a hand-written service worker instead of `vite-plugin-pwa` (no new dependency; Vite 8 compatibility unknown). The Firestore collections are unchanged.
- **Left off:** committed and pushed, **not deployed**. Next: deploy, then Nate tests signed-in offline on his phone. After that, CSV import.

### 2026-12-15 (b)
- **Done:** recorded Nate's answers (goal, priorities, decisions). Removed the AI label scanner completely: the `ApiWarningModal`, its store flag, `LabelScanResult`, the `ai_scan` source, `VITE_ANTHROPIC_API_KEY`, `api.anthropic.com` from the CSP, and the `@anthropic-ai/sdk` dependency. Rewrote README and GETTING_STARTED, marked BUILD_SUMMARY historical, removed dead spec links. Committed to `main`.
- **Decided:** USDA is fine. Commit straight to `main`. Next up is offline → CSV import → cup weights; barcode later.
- **Left off:** the scanner removal is committed but **not deployed**. Next session: start on offline mode, and ask Nate the open questions about recipes → meals.

### 2026-12-15 (a)
- **Done:** created `CHANGELOG.md` (backfilled from git history, docs and the June backup), this `HANDOFF.md`, and `CLAUDE.md` with session rules.
- **Found:** the docs claimed three features that were never built: the AI scanner, offline/install support and CSV import.

### 2026-12-13
- **Done:** built flexible units, fraction entry and sliders, weight↔volume conversion with USDA auto-fill, optional add-ins on meal cards and adding ingredients while logging. Committed `ffffcc3`, pushed and deployed.
- **Decided:** meal templates are the "cards" (no new data type). Logs store base-unit `quantity` plus the measured `unit` and `amount`.
- **Left off:** not clicked through in the live app (needs login). Nate to fill in cup weights on existing ingredients.

### 2026-12-11
- **Done:** found that four months of deployed work (USDA search, date ranges, form refactor) had never been committed. Committed it as `ab28aab` and pushed `main`. Fixed pushing by removing a stale `core.sshCommand` and switching the remote to HTTPS.

### 2026-08 (inferred)
- USDA search, dashboard date ranges and the shared ingredient form were built between about Aug 6 and Aug 18 and deployed 2026-08-19, but not committed until 2026-12-11.

### 2026-07-31
- Renamed Nourish → Nutrient, locked down Firestore rules and hosting headers, fixed CSP for Vite and reCAPTCHA, added custom nutrients.
