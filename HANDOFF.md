# Nutrient — Handoff

Read this first. It's the running record of where the project stands. Update it at the end of every session; see `CLAUDE.md`. Finished changes are listed in [CHANGELOG.md](./CHANGELOG.md).

_Last updated: 2026-12-15_

## Project goal

Nutrient is a private, single-user nutrition and weight tracker for Nate. You build **ingredient cards**, combine them into **recipes**, and build **meals** from recipes and ingredients with default portions that can be overridden with sliders when logging. Nutrients and weight are tracked over time.

**Done =** logging a repeat meal takes seconds.

**Long-term idea:** merge with Nate's habit tracker app.

## Current state

**Live:** https://nutrient-2026.web.app (Firebase Hosting, project `nutrient-2026`). Last deploy 2026-12-13, commit `ffffcc3`. Changes committed since then are **not deployed yet** (see CHANGELOG `[Unreleased]`); deploying them also drops `api.anthropic.com` from the live CSP.

**What works:**
- Sign-in with email and password, locked to one account. The account's email is set in `firestore.rules`.
- **Ingredient library:** manual entry, USDA FoodData Central search, custom nutrients, serving size, and an optional "1 cup weighs X g" field so the same ingredient can be measured by weight or volume.
- **Meal templates (the UI still calls them "meals"):** ingredients with default amounts. Unchecked ingredients are optional add-ins.
- **Logging:** meals and single ingredients, entered in any unit with fractions or a slider. Add-ins are one tap, and ingredients can be added on the fly while logging a meal. Weight logging is in lbs or kg.
- **Dashboard:** configurable trackers (built-in and custom nutrients), a date range picker and a weight chart.
- **Data:** CSV/TSV export of logs.

**Gap to the goal:** the current meal templates are really recipes (ingredients only). There's no "recipe" naming yet, and a meal can't be built from recipes plus ingredients.

**Not built:** offline mode, installing as an app, CSV import, barcode scanning.

## In progress

Nothing. Nate confirmed nothing is being worked on outside these sessions (2026-12-15).

## Next up

In Nate's order:

1. **Offline mode:** Firestore offline persistence plus an installable PWA (web manifest + service worker).
2. **CSV import.**
3. ~~**Docs refresh.**~~ Done 2026-12-15: README and GETTING_STARTED rewritten, BUILD_SUMMARY marked historical.
4. **Cup weights:** fill in "1 cup weighs X g" on existing ingredients (milk, cereals, etc.). This is data entry in the app. Also re-save older meal cards so their amounts show in friendly units.

**Later / nice-to-have:**
- Barcode scan that looks up USDA branded foods.

**Goal work, not yet scheduled:**
- Rename "meal" → "recipe" in the UI, then add meals built from recipes plus ingredients, with default portions and slider overrides.
- TODO: ask Nate — where do these rank against the list above?

## Open questions / decisions needed

- TODO: ask Nate — **Recipes → meals data model.** When a meal includes a recipe, should logging it let you adjust the recipe's individual ingredients, or only the recipe's overall portion?
- TODO: ask Nate — **Habit tracker merge.** Which app is it, and does it also use Firebase? This affects whether to keep data shapes compatible.

**Decided 2026-12-15:**
- AI label scanner removed entirely (code, cost popup, env var, CSP, SDK).
- USDA as a data source is fine; README updated to say so.
- Dead links to `NUTRIENT_SPEC.md` / `FIREBASE_SETUP.md` removed.
- Keep committing straight to `main`.

## Known issues and gotchas

- **Pushing.** It works over HTTPS via Git Credential Manager. The SSH key isn't registered with GitHub. A stale `core.sshCommand` from a sandboxed session was removed from `.git/config` on 2026-12-11.
- **`.firebaserc` is gitignored.** Always pass `--project nutrient-2026` to the Firebase CLI.
- **Firebase Storage isn't provisioned.** `storage.rules` exists but is intentionally left out of `firebase.json`; adding it back breaks deploys until Storage is enabled. Nothing needs Storage now that the scanner is gone.
- **CSP lives in `firebase.json`.** Any new external API must be added to `connect-src` or the browser blocks it in production only (dev isn't affected). Offline mode's service worker may need `worker-src` / `manifest-src` too.
- **Browser caching.** `index.html` is cached for up to an hour after a deploy, so hard-refresh to see changes. A service worker will change this; plan an update prompt.
- **Weight ↔ volume needs data.** Units only convert between weight and volume if the ingredient has the "1 cup weighs" value. Otherwise the unit picker only offers same-kind units.
- **Logs before 2026-12-13** have no `amount` field. Their `quantity` is in the ingredient's base unit, and the display code handles both.
- **Internal names.** Meal templates are stored in Firestore as `meals` plus `variables` (one per ingredient row). A UI rename to "recipe" doesn't need to rename the collections.
- **Lint.** `npm run lint` reports 2 errors that predate the recent work: `AuthScreen.tsx` uses `any`, and `NavBar.tsx` has an unused `error` variable.
- **Bundle size.** The build warns about a JS chunk over 500 kB. Harmless for now.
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
