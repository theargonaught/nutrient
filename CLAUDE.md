# CLAUDE.md

## Session routine (required)

- **At the start of every session, read [HANDOFF.md](./HANDOFF.md).** It holds the current state, what's in progress, what's next, open questions and gotchas. Trust it over README.md / GETTING_STARTED.md where they disagree.
- **After any meaningful change, and before ending a session:**
  1. Add an entry to [CHANGELOG.md](./CHANGELOG.md). Use Keep a Changelog style: Added / Changed / Fixed / Removed. Put it under `[Unreleased]` until it's deployed, then move it under a dated `## YYYY-MM-DD` heading. Mark anything not confirmed with "(inferred)".
  2. Update HANDOFF.md: **Current state**, **In progress**, **Next up**, and the "Last updated" date. Add a **Session log** entry at the top saying what was done, what was decided and where you left off.
- Don't guess Nate's goals or priorities. Leave a `TODO: ask Nate` in HANDOFF.md instead.

## Project quick facts

- React 19 + Vite + TypeScript + Tailwind + Zustand. Firebase for Auth, Firestore and Hosting.
- Deploy: `npm run build` then `npx firebase deploy --only hosting --project nutrient-2026`.
- New external APIs must be added to the CSP `connect-src` in `firebase.json`.
- Ingredient nutrition is stored per one `baseUnit`. All unit conversion goes through `src/utils/units.ts`.
