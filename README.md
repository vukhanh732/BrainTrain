# Brain Trainer

**[Live demo](https://braintrain.space)** · **[Engineering showcase](https://braintrain.space/showcase)**

![Dashboard](public/screenshots/dashboard.png)

Gamified brain-training web app, free forever: 6 games (maths, memory, focus, pattern
recognition, reaction, typing), a persistent Elo ranking system, streaks, per-game customization,
detailed insights, and a global/per-game leaderboard. No paid tier — an optional Buy Me a
Coffee link is the only monetization.

`Next.js 16` `TypeScript` `Tailwind CSS v4` `Supabase` `Vitest`

## What's here

- **6 fully built games** — Mental Maths, Memory, Focus, Pattern Recognition, Reaction, Typing —
  each with its own adaptive-difficulty tiers, per-game customization, and a results screen.
- **Brain Elo** — a League-of-Legends-style ranked system (10 tiers, with divisions through
  Diamond) with a real stakes multiplier: gains shrink and losses grow the higher your tier,
  reconstructed by replaying session history rather than stored as a separate ledger.
- **Streaks** with a weekly-refill freeze, so one missed day doesn't reset your progress.
- **Insights** — per-game trend charts, time-of-day performance breakdowns, and ranked
  improvement suggestions, computed from session data via pure, unit-tested functions.
- **Global leaderboard**, opt-in.

| Game in progress | Insights | Leaderboard |
| --- | --- | --- |
| ![Game](public/screenshots/game-play.png) | ![Insights](public/screenshots/insights.png) | ![Leaderboard](public/screenshots/leaderboard.png) |

## Technical highlights

- **Brain Elo** (`src/lib/elo.ts`): tier/division math plus a difficulty-stakes multiplier
  (`eloDeltaForSession`), fully unit-tested, no dedicated Elo-history table — it's replayed
  chronologically from `game_sessions` whenever needed (see `replayEloHistory` in
  `src/lib/insights.ts`).
- **Insights charts are hand-built inline SVG** (`src/components/insights-charts.tsx`) —
  no charting library dependency for a line chart, sparkline, and bar chart.
- **Verification approach**: Vitest covers the core pure-logic modules (scoring, difficulty
  ramp, streak date math, Elo, insights, and each game's problem/sequence/puzzle
  generators). Beyond unit tests, all 5 games were verified end-to-end via headless-browser
  smoke tests against a real Supabase project, with results confirmed directly against the
  database afterward — not mocked.
- **Adaptive difficulty** is a cross-session ramp: the accuracy from your last session
  (`nextDifficultyLevel`) sets the tier your next session starts at, layered under the
  explicit Warm Up → Expert tier picker every game has, so you can always choose to play
  harder or easier regardless of where the auto-ramp last left you.
- **Design source**: `design/` — mockups exported as `.dc.html`, not runnable code. The
  palette, fonts, and component shapes in `src/app/globals.css` and the UI components are
  derived from `design/Brain Trainer - Design System.dc.html`.

## Running locally

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase values, see docs/SETUP.md
npm run dev
```

- **Setup**: see `docs/SETUP.md` for what you need to create (Supabase project, Google
  OAuth client) before this runs against real data.
- **Deploying**: see `docs/DEPLOY.md` for the Vercel + custom domain steps.
- **Open questions / assumptions log**: `docs/OPEN_QUESTIONS.md` — every product/technical
  decision made without a direct answer from the project owner, so nothing was silently
  guessed and forgotten.

## Database

SQL migrations live in `supabase/migrations/`, applied in filename order. Either
`supabase link && supabase db push` (Supabase CLI) or paste each file into the Dashboard's
SQL Editor.

## Testing

`npm test` runs Vitest against the pure logic (Brain Score normalization, adaptive
difficulty, streak date math, Elo, insights, and each game's problem/sequence/trial/puzzle
generators). The gameplay → save → dashboard round trip has been verified end-to-end
against a real Supabase project for all 5 games via headless-browser smoke tests — see
`docs/OPEN_QUESTIONS.md` for exactly what was checked.

## Status

All 9 planned build steps are complete:

1. ✅ Project scaffold + Supabase auth + protected routes
2. ✅ Database schema + Go/No-Go working end-to-end
3. ✅ All 5 games, verified end-to-end against a real Supabase project
4. ✅ Leaderboard (global rank, dashboard preview, full page, opt-in)
5. ✅ Free-forever pivot — every feature unlocked for every account
6. ✅ Per-game customization (round length/lives/pace)
7. ✅ Streaks (current/longest, weekly-refill freeze)
8. ✅ Insights engine (per-game + overall stats, Elo-over-time, suggestions)
9. ✅ Final polish + deployment
