# Open Questions & Assumptions Log

Started 2026-07-23. You stepped away and asked me to keep building rather than block on
questions — so every place I had to make a judgment call is logged here instead of stalling.
Nothing below is final; correct any of it and I'll adjust the code.

## Answered

- **Stripe/Resend can come later** — confirmed. Steps 1-4 (auth, all 5 free games, leaderboard)
  need zero billing code. Stripe is step 5, Resend is step 8, per your own build order.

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

3. **Brain Score formula**: spec says "composite score combining normalized performance across
   all 5 categories" but doesn't define the normalization. My working assumption (implemented in
   `src/lib/scoring/brainScore.ts` once written): each game has its own score-normalization curve
   mapping raw performance to a 0-1000 scale calibrated against typical human performance ranges
   for that game type (not just personal min/max, so a new user with one session still gets a
   meaningful number instead of always maxing out); Brain Score = simple average of the 5
   normalized category scores, using a category's last-known best if the user hasn't played it
   yet at half weight... **actually simplify**: Brain Score = mean of per-category normalized
   scores, where an unplayed category counts as 0. Flag this for review — the "unplayed = 0"
   choice punishes new users; alternative is to only average played categories. Will default to
   averaging only played categories (friendlier for new users) unless told otherwise.

4. **Difficulty ramp thresholds**: "ramps up after N correct in a row, down after 2 wrong in a
   row" — N left unspecified. Defaulting to N=5 consecutive correct to level up, 2 consecutive
   wrong to level down, symmetric across all 5 games' adaptive difficulty. Tune later per-game
   if playtesting shows a game feels too fast/slow to ramp.

5. **Streak freeze refill**: "1 per week" — assuming freezes reset to 1 (not cumulative) every
   Monday 00:00 UTC-normalized-to-user-timezone, capped at 1 available at a time, auto-consumed
   the first time a day is missed rather than requiring manual activation.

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
