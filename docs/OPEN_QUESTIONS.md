# Open Questions & Assumptions Log

Started 2026-07-23. You stepped away and asked me to keep building rather than block on
questions — so every place I had to make a judgment call is logged here instead of stalling.
Nothing below is final; correct any of it and I'll adjust the code.

## Answered

- **Stripe/Resend can come later** — confirmed. Steps 1-4 (auth, all 5 free games, leaderboard)
  need zero billing code. Stripe is step 5, Resend is step 8, per your own build order.

## Cannot fully verify without your input

- **Live gameplay end-to-end**: `create-next-app` installed Next.js **16.2.11** (satisfies your
  "14+"), which renamed `middleware.ts` → `proxy.ts` (same job: session refresh + route
  protection, now nodejs-runtime only, no edge) — handled in `src/proxy.ts` /
  `src/lib/supabase/proxy.ts`. I verified: typecheck, lint, and `next build` all pass; the dev
  server correctly redirects unauthenticated requests away from `/dashboard` and
  `/games/go-no-go`; the landing/login/signup pages render. I could **not** verify the actual
  Go/No-Go play loop against a real database (sign up → play a round → session saved → dashboard
  reflects best/last score → streak updated) because no real Supabase project is connected yet —
  only placeholder env vars. The pure logic behind that flow (scoring, difficulty adaptation,
  streak date math) has unit tests (`npm test`, 24 passing), but the Supabase read/write path
  itself is unverified. Once you hand me a real Supabase URL/keys (see docs/SETUP.md), I'll do a
  full smoke test through the browser before calling this step done.

## Still open — needs your input when you're back

1. **Supabase project**: do you have one created yet? I'm scaffolding auth code against
   `process.env.NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` /
   `SUPABASE_SERVICE_ROLE_KEY`, and writing the schema as SQL migration files under
   `supabase/migrations/`. Until you give me a real project's URL/keys (or run the migrations
   yourself via `supabase db push` / the SQL editor), I can build and type-check everything but
   can't actually exercise sign-up/login or hit the DB. Let me know when a project exists and
   I'll wire up `.env.local` and do an end-to-end smoke test.

2. **Google OAuth**: needs a Google Cloud OAuth client (client ID/secret) registered in the
   Supabase Auth provider settings, with the Supabase callback URL added to the Google Console's
   authorized redirect URIs. I'll document the exact steps in `SETUP.md`, but I can't create the
   Google Cloud credentials for you.

3. **Brain Score formula** (implemented in `src/lib/scoring.ts`, unit-tested): each played
   category's score = `accuracy * 700 + (difficulty_level / 5) * 300`, giving a 0-1000 range that
   rewards both correctness and how far the user has ramped up. Brain Score = the mean of that
   across only the categories the user has actually played (an unplayed game doesn't drag the
   average down to 0 — friendlier for new users, per your build-order emphasis on sensible empty
   states). Recomputed and cached on `user_profiles.brain_score` after every session.

4. **Difficulty ramp thresholds**: the spec's "N correct in a row / 2 wrong in a row" language
   describes Quick Fire's real-time in-round ramp specifically; for the general cross-session
   adaptive-difficulty mechanic (item 6, applies to all 5 games — "adjusts starting difficulty on
   next play based on last performance"), I implemented `nextDifficultyLevel()` in
   `src/lib/scoring.ts` as accuracy-threshold based instead: session accuracy ≥90% levels up,
   <60% levels down, else holds — same rule for every game for now, levels 1-5. Quick Fire's own
   in-round ramp (once built) is a separate, additional mechanic layered on top of this.

5. **Streak freeze refill**: "1 per week" — implemented in `src/lib/streaks.ts` (unit-tested) as
   a rolling 7-day window from whenever it last refilled (`freezes_reset_on`), not a fixed
   Monday reset — refills to 1 (not cumulative) the first time a play is recorded on/after that
   date. Auto-consumed the first time exactly one day is missed, rather than requiring manual
   activation.

6. **Leaderboard "This Week" window**: assuming ISO week (Monday-Sunday), computed in UTC for
   the cached ranking job/query rather than per-user timezone (per-user-timezone leaderboards
   don't rank consistently against each other). All-Time has no window.

7. **Testing approach**: no framework specified. Planning Vitest for unit tests (scoring,
   difficulty adaptation, streak logic, insights math — all pure functions, high value to test)
   and Playwright for a small number of critical-path e2e tests (sign up → play a game → see
   score on dashboard; upgrade flow once Stripe exists). Will not chase 100% coverage — focus on
   the logic that's easy to get subtly wrong (scoring, streak edge cases, timezone handling).

8. **Package manager**: using npm (matches your Vercel/Supabase-default-friendly setup, no
   reason to introduce pnpm/yarn unless you prefer one).

9. **Recall Sprint free-tier starting sequence length**: spec gives free users "fixed 60s
   memorize window" but doesn't state a starting length. Defaulting to 4 items, ramping per the
   adaptive difficulty rule above.

10. **Timezone source for email reminders / streak day boundaries**: using the timezone the user
    selects in notification settings (stored per-user) for reminder timing and streak
    day-boundary calculation, defaulting to browser-detected timezone at signup. Falls back to
    UTC if never set.

Reply with corrections any time — I'll treat silence on an item as "assumption approved" once
we reach the step that depends on it, but will call it out again at that point if it's a
Premium-tier or billing-affecting choice.
