# Brain Trainer

Gamified brain-training web app: 5 free-forever games (math, memory, focus, pattern
recognition, reaction), a single premium tier (streaks, customization, daily challenge, email
reminders, on-demand insights), and a global/per-game leaderboard.

- **Stack**: Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Supabase (Auth + Postgres),
  Stripe (billing, not wired yet), Resend (email, not wired yet), Recharts (stats, not wired yet).
- **Design source**: `design/` — mockups exported as `.dc.html`, not runnable code. The palette,
  fonts, and component shapes in `src/app/globals.css` and the UI components are derived from
  `design/Brain Trainer - Design System.dc.html`.
- **Setup**: see `docs/SETUP.md` for what you need to create (Supabase project, Google OAuth
  client) before this runs against real data.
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
streak date math) — the parts riskiest to get subtly wrong and the only parts testable without a
live Supabase project. The actual gameplay → save → dashboard round trip for Go/No-Go is
implemented but not yet verified end-to-end; see docs/OPEN_QUESTIONS.md.

## Status

Build proceeding through the step order in the original spec:

1. ✅ Project scaffold + Supabase auth + protected routes + empty dashboard shell
2. ⏳ Database schema done; Go/No-Go implemented end-to-end but unverified against a real
   Supabase project (docs/OPEN_QUESTIONS.md) — this is the checkpoint you asked to review
3. Remaining four free games
4. Leaderboard
5. Stripe (checkpoint — review before continuing)
6. Game customization
7. Streaks
8. Email reminders
9. Insights engine
10. Daily Challenge
11. Final polish pass
