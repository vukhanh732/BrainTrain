# Brain Trainer

Gamified brain-training web app, free forever: 5 games (math, memory, focus, pattern
recognition, reaction), streaks, per-game customization, detailed insights, Brain Elo ranking,
and a global/per-game leaderboard. No paid tier — an optional Buy Me a Coffee link is the only
monetization.

- **Stack**: Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Supabase (Auth + Postgres).
  Charts are hand-built inline SVG, no charting library dependency.
- **Design source**: `design/` — mockups exported as `.dc.html`, not runnable code. The palette,
  fonts, and component shapes in `src/app/globals.css` and the UI components are derived from
  `design/Brain Trainer - Design System.dc.html`.
- **Setup**: see `docs/SETUP.md` for what you need to create (Supabase project, Google OAuth
  client) before this runs against real data.
- **Deploying**: see `docs/DEPLOY.md` for the Vercel + custom domain steps.
- **Open questions / assumptions log**: `docs/OPEN_QUESTIONS.md` — every product/technical
  decision made without a direct answer from you, so nothing was silently guessed and forgotten.

## Running locally

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase values, see docs/SETUP.md
npm run dev
```

## Database

SQL migrations live in `supabase/migrations/`, applied in filename order. Either
`supabase link && supabase db push` (Supabase CLI) or paste each file into the Dashboard's SQL
Editor.

## Testing

`npm test` runs Vitest against the pure logic (Brain Score normalization, adaptive difficulty,
streak date math, and each game's problem/sequence/trial/puzzle generators). The gameplay → save
→ dashboard round trip has been verified end-to-end against a real Supabase project for all 5
games via headless-browser smoke tests — see docs/OPEN_QUESTIONS.md for what exactly was checked.

## Status

1. ✅ Project scaffold + Supabase auth + protected routes + empty dashboard shell
2. ✅ Database schema + Go/No-Go working end-to-end, verified against a real Supabase project
   — this was the checkpoint you asked to review
3. ✅ Remaining four free games (Quick Fire, Recall Sprint, Stroop Test, Matrix Puzzle), all
   verified end-to-end against a real Supabase project
4. ✅ Leaderboard (global rank stat, dashboard preview card, full `/leaderboard` page, opt-in flow)
5. ✅ Free-forever pivot — dropped the planned Stripe paid tier entirely; every feature (streaks,
   customization, insights) is unlocked for every account. Optional Buy Me a Coffee link instead,
   see `docs/OPEN_QUESTIONS.md`.
6. ✅ Game customization (round length/lives/pace per game, free for everyone)
7. ✅ Streaks (current/longest streak, weekly-refill freeze)
8. ✅ Insights engine (per-game deep stats + overall profile view, Elo-over-time chart, best
   time of day, ranked improvement suggestions — `/insights`, unit-tested)
9. Final polish pass
