# Open Questions & Assumptions Log

Started 2026-07-23. You stepped away and asked me to keep building rather than block on
questions — so every place I had to make a judgment call is logged here instead of stalling.
Nothing below is final; correct any of it and I'll adjust the code.

## Answered

- **Stripe/Resend can come later** — confirmed. Steps 1-4 (auth, all 5 free games, leaderboard)
  need zero billing code. Stripe is step 5, Resend is step 8, per your own build order.
- **Supabase project exists**, with the new publishable/secret key format (not the legacy
  anon/service_role keys, which Supabase is retiring). These are functional drop-in replacements
  — the SDK treats keys as opaque strings, no code logic changes — so `src/lib/supabase/*.ts`
  now reads `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` instead of
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY`. See `docs/SETUP.md`.

## Verified against your real Supabase project (2026-07-22)

- **Live gameplay end-to-end**: ran a headless-browser smoke test (Playwright) against `npm run
  dev` wired to your actual project — log in → dashboard empty state → play a full 30s Go/No-Go
  round → results screen → back to dashboard showing updated stats. Confirmed by querying the DB
  directly afterward: `game_sessions` got the row (score 12, accuracy 0.8636), `user_stats`
  upserted correctly (best/last score, difficulty level, last_accuracy), `user_streaks` updated
  (current_streak: 1, freezes_reset_on: +7 days), and `user_profiles.brain_score` recomputed to
  665 — which matches `categoryScore(0.8636, 1)` exactly, so the formula in `src/lib/scoring.ts`
  is confirmed correct end-to-end, not just in unit tests. Zero console errors. Used the Admin
  API (secret key) to create a pre-confirmed test user rather than real sign-up, since Supabase's
  default project has a low confirmation-email rate limit that a real signup flow would hit
  immediately in testing — this doesn't touch the sign-up code path itself, which is unverified
  by this particular test (worth trying a real sign-up once, whenever convenient). Test user and
  all its rows (cascade-deleted cleanly) were removed afterward.
- `create-next-app` installed Next.js **16.2.11** (satisfies your "14+"), which renamed
  `middleware.ts` → `proxy.ts` (same job: session refresh + route protection, now
  nodejs-runtime only, no edge) — handled in `src/proxy.ts` / `src/lib/supabase/proxy.ts`.

## Still open — needs your input when you're back

1. **Google OAuth**: needs a Google Cloud OAuth client (client ID/secret) registered in the
   Supabase Auth provider settings, with the Supabase callback URL added to the Google Console's
   authorized redirect URIs. I'll document the exact steps in `SETUP.md`, but I can't create the
   Google Cloud credentials for you.

2. **Brain Score formula** (implemented in `src/lib/scoring.ts`, unit-tested): each played
   category's score = `accuracy * 700 + (difficulty_level / 5) * 300`, giving a 0-1000 range that
   rewards both correctness and how far the user has ramped up. Brain Score = the mean of that
   across only the categories the user has actually played (an unplayed game doesn't drag the
   average down to 0 — friendlier for new users, per your build-order emphasis on sensible empty
   states). Recomputed and cached on `user_profiles.brain_score` after every session.

3. **Difficulty ramp thresholds**: the spec's "N correct in a row / 2 wrong in a row" language
   describes Quick Fire's real-time in-round ramp specifically; for the general cross-session
   adaptive-difficulty mechanic (item 6, applies to all 5 games — "adjusts starting difficulty on
   next play based on last performance"), I implemented `nextDifficultyLevel()` in
   `src/lib/scoring.ts` as accuracy-threshold based instead: session accuracy ≥90% levels up,
   <60% levels down, else holds — same rule for every game for now, levels 1-5. Quick Fire's own
   in-round ramp (once built) is a separate, additional mechanic layered on top of this.

4. **Streak freeze refill**: "1 per week" — implemented in `src/lib/streaks.ts` (unit-tested) as
   a rolling 7-day window from whenever it last refilled (`freezes_reset_on`), not a fixed
   Monday reset — refills to 1 (not cumulative) the first time a play is recorded on/after that
   date. Auto-consumed the first time exactly one day is missed, rather than requiring manual
   activation.

5. **Leaderboard "This Week" window**: assuming ISO week (Monday-Sunday), computed in UTC for
   the cached ranking job/query rather than per-user timezone (per-user-timezone leaderboards
   don't rank consistently against each other). All-Time has no window.

6. **Testing approach**: no framework specified. Planning Vitest for unit tests (scoring,
   difficulty adaptation, streak logic, insights math — all pure functions, high value to test)
   and Playwright for a small number of critical-path e2e tests (sign up → play a game → see
   score on dashboard; upgrade flow once Stripe exists). Will not chase 100% coverage — focus on
   the logic that's easy to get subtly wrong (scoring, streak edge cases, timezone handling).

7. **Package manager**: using npm (matches your Vercel/Supabase-default-friendly setup, no
   reason to introduce pnpm/yarn unless you prefer one).

8. **Recall Sprint free-tier starting sequence length**: spec gives free users "fixed 60s
   memorize window" but doesn't state a starting length. Defaulting to 4 items, ramping per the
   adaptive difficulty rule above.

9. **Timezone source for email reminders / streak day boundaries**: using the timezone the user
    selects in notification settings (stored per-user) for reminder timing and streak
    day-boundary calculation, defaulting to browser-detected timezone at signup. Falls back to
    UTC if never set.

## Step 3 — the remaining four games (2026-07-23)

Built from the `design/Brain Trainer - Game *.dc.html` mockups plus the assumptions already
logged above (#3, #8). All four verified end-to-end against your real Supabase project —
played each one via a headless-browser smoke test, then confirmed directly in the DB that
`game_sessions`/`user_stats`/`user_profiles.brain_score` all updated correctly (Recall Sprint's
adaptive level even ramped 1→2 after a 100%-accuracy round, exactly as `nextDifficultyLevel`
predicts). Zero console errors.

- **Quick Fire**: 45s round (mockup didn't specify; arithmetic needs more per-item time than
  Go/No-Go's reaction taps), 3 lives (mistake tolerance), operators unlock by level
  (+/− → +/−/× → +/−/×/÷ at level 5). Implemented the in-round streak ramp from assumption #3:
  3-correct-in-a-row speeds up mid-round, 2-wrong-in-a-row eases off — separate from the
  cross-session adaptive level, which still comes from session accuracy afterward.
- **Recall Sprint**: honored the existing 60s fixed memorize window + 4-item starting length
  (assumption #8) even though 60s reads as generous for a short digit sequence — nothing since
  has corrected it, and a 1.5s "Time's up!" transition (per the mockup) leads into an *untimed*
  recall phase, since the challenge is memory, not typing speed. Score = digits recalled in the
  correct position (classic digit-span scoring), not just pass/fail.
- **Stroop Test**: 30s round, self-paced (no per-trial timer). Difficulty scales the
  incongruent-trial rate (word text conflicting with ink color) from 50% at level 1 to 100% at
  level 5, rather than adding a response-window countdown — that's the one dimension the mockup
  and classic Stroop task actually vary.
- **Matrix Puzzle**: 45s round. Kept a single, consistent grid rule (`rotation = 45° × (row +
  col)`, missing cell always bottom-right) rather than swapping rule types — a shifting rule
  would work against "pattern recognition" as a trainable skill. Difficulty instead shrinks the
  angular gap between the correct choice and its distractors (90° apart at level 1, down to 45°
  at level 5), making wrong answers look more similar to spot.

## Deepening Quick Fire & Recall Sprint, premium preview (2026-07-23)

You asked me to look at Drill Your Skill (drillyourskill.com) and Memory League
(memoryleague.com) for inspiration, fix Recall Sprint (which you said "wasn't working"), and
unlock premium for everyone so you can preview it. Researched both sites (web search + fetch)
rather than guessing:

- **Root cause of "Recall Sprint isn't working"**: confirmed by literally sitting through it —
  a 4-item sequence held on screen for a flat, unrelated 60s (assumption #8/#9) with zero
  feedback. That reads as frozen, not slow. Fixed: memorize time now scales with sequence length
  (`sequenceLength(level) * 1400ms + 1000ms` — ~6.6s at level 1 up to ~17.8s at level 5), and
  sequences now grow to 12 items at level 5 (was capped at 8) — closer to Memory League's actual
  format (show the whole set at once, blank it, recall at your own pace, 1 point per correct
  digit — which the scoring already matched).
- **Quick Fire**, from Drill Your Skill: added named difficulty tiers (Warm Up/Easy/Medium/Hard/
  Expert) you pick before a round instead of only ever getting whatever the adaptive ramp left
  you at, plus a Survival-style per-problem countdown (7s down to 3s by tier) shown as a shrinking
  bar — missing it costs a life just like a wrong answer. Verified live: Expert tier correctly
  unlocks division, and a timeout correctly costs a life and advances to the next problem.
- **Stroop Test and Matrix Puzzle untouched** — neither reference site is a focus/pattern game,
  so I didn't have a concrete target to build toward for those two. Say the word if you want them
  deepened too and what "deeper" should mean there.
- **Premium unlocked for everyone**: `getSubscriptionStatus()` now always returns `"premium"`
  (temporary, clearly marked in the code, revert once Stripe/step 5 exists). This actually
  unlocks the Streak card now, since streak tracking already runs quietly for every session
  regardless of plan — real current streak, longest streak, and freezes now show. Insights,
  Daily Challenge, and game customization (steps 9/10/6) don't exist yet, so flipping the flag
  doesn't reveal anything for those — I relabeled the Insights card "Coming soon" rather than
  leave a "PRO"/"Unlock Premium" badge that no longer means anything now that the plan flag is
  forced on.

## Games are "too simple" pass 2, Matrix Puzzle bug, reaction timing, background (2026-07-24)

- **Matrix Puzzle was a real bug, not just "simple"**: the grid used a plain rotated square as
  the shape, and a square only has 2 visually-distinguishable rotation states (axis-aligned vs.
  diamond) — rotating it in fine 45° steps meant most of the "8 rotation values" looked pixel
  identical, so the puzzle wasn't reliably solvable by eye. Rebuilt it the way real Raven's-style
  generators actually work: shape is constant per column, count is constant per row, color joins
  as a third attribute from level 3 up — three independent, genuinely visible rules instead of
  one invisible one. Verified live: the grid and answer choices are now legible and the correct
  answer is inferable from the visible cells.
- **Go/No-Go timing**: the response-window floor (650ms) and inter-trial gap floor (300ms) at max
  difficulty put trials close enough together that they could overlap the previous trial's
  reaction time — that's what read as "not humanly possible" rather than "hard." Raised both
  floors (800ms response window, 450-900ms gap) to stay within normal choice-reaction-time
  territory even at Expert.
- **Quick Fire**: added per-operation practice modes (Addition/Subtraction/Multiplication/
  Division/Squares, plus the original Mixed) so you can drill one operation on purpose. Difficulty
  now scales operand digit count directly per tier (1 digit at Warm Up up to 5 digits at Expert
  for +/−; multiplication/division scale each operand's digit count independently since 3×2-digit
  is much harder than 2×1-digit; Squares runs 1-9 at Warm Up up to 100-150 at Expert). Raised
  `MAX_ENTRY_LENGTH` to 7 since answers can now run past 4 digits.
- **Recall Sprint modes**: added Cards (real 52-card deck, no repeats), Images (30-icon pool), and
  Names & Faces (30-name pool with generated color+initials avatars, no real photos — avoids
  licensing questions entirely). Names & Faces is a pairing task (matches Memory League's actual
  design): recall shows faces in a reshuffled order and you supply the name, rather than
  reproducing presentation order. **Found and fixed a real bug via testing**: a fixed 2-letter
  avatar-initials prefix collides for real name pairs in the pool (Noah/Nora, James/Jack,
  Charlotte/Chloe) — when both land in the same round, two faces would render as identical,
  undistinguishable avatars. Fixed with `avatarInitials()`, which finds the shortest prefix that's
  actually unique for that round's specific names (unit-tested against the real pool, not just
  hand-picked examples).
- **Background**: replaced the static blurred circles with `AmbientBackground` — the same blobs,
  now slowly drifting/pulsing via CSS keyframes, plus a soft pointer-following glow written
  directly to CSS custom properties on pointer move (never React state, so it never triggers a
  re-render). Everything respects `prefers-reduced-motion` and only animates `transform`/`opacity`.
  Kept the existing category-color palette rather than introducing new colors.
- **Stroop Test and Matrix Puzzle's core rule are untouched beyond the bug fix** — the "too
  simple" feedback named Quick Fire and Recall Sprint specifically; say the word if Stroop needs
  deepening too.

## Favicon, Brain Elo, cursor bug, game shell polish (2026-07-24)

- **Favicon**: no image-generation tool was available, so I hand-built one via Next's code-based
  icon convention (`src/app/icon.tsx` + `apple-icon.tsx`, using `next/og`'s `ImageResponse`) rather
  than an external asset — a 2x2 grid of the four main game accent colors on the dark surface
  color, echoing the colored-square icon language already used per-game elsewhere in the app.
  Deleted the stale `create-next-app`-generated `favicon.ico` placeholder so only the new mark
  serves (confirmed via a real browser: the `<link rel="icon">` now points at `/icon`, not the
  old `.ico`).
- **What Brain Score actually does** (context for the Brain Elo request): each played game's
  performance is normalized to 0-1000 via `accuracy*700 + (level/5)*300` (`scoring.ts`), then
  averaged across only the games you've actually played, recomputed after every session.
- **Brain Elo**: kept that exact number and computation (no migration needed) and added a
  League-of-Legends-style tier presentation on top of it (`src/lib/elo.ts`, unit-tested): 10 tiers
  of 100 points each (Iron/Bronze/Silver/Gold/Platinum/Emerald/Diamond/Master/Grandmaster/
  Challenger), with Iron through Diamond split into 4 divisions (IV lowest to I highest, same
  convention LoL uses) and Master+ divisionless like the real game. Dashboard ring and badge are
  now tier-colored instead of a flat maths-orange, with a "pts to next rank" caption; leaderboard
  rows now show each player's tier next to their raw score too. Challenger reuses the app's
  existing premium gold gradient rather than a new color, since that's already the established
  "top tier" visual language (Pro badge, new-personal-best star).
- **Back button cursor**: root cause was that browsers default `<button>` to `cursor: default`
  (unlike `<a>`, which defaults to `pointer`) — this affected every button in the app, not just
  the one you happened to notice. Fixed with one global rule (`button:not(:disabled) { cursor:
  pointer }`) rather than patching individual buttons.
- **Game window size + "fun" pass**: `GameShell` grew from 420px/640px to 560px/720px
  (max-width/min-height), gained a soft per-game colored glow behind the card and a matching
  tinted border/shadow (was flat gray for every game before), and now animates each phase
  transition (pre → play → results) with a brief fade+rise instead of an instant swap. Every
  interactive button across all 5 games got tactile press feedback (`active:scale-*`), matching
  the "physical push" convention already used sparingly elsewhere in the app. Quick Fire
  specifically (the one you called "just something to open and type in numbers") now flashes the
  problem green with a pop on a correct answer and red with a shake on a wrong one/timeout —
  verified live via a full round.

## Real Elo grind, per-game customization parity, mandatory usernames, real logo (2026-07-24)

**⚠️ Needs a manual step before this works against your real Supabase project**: two new
migrations (`0009_brain_elo.sql`, `0010_username_unique.sql`) add a `brain_elo` column and a
unique index on `display_name` — until you run them, the dashboard and every game's "save score"
step will fail (both now read/write `brain_elo`). Paste both files into the SQL Editor, in that
order. `docs/manual-migration-bundle.sql` has been regenerated but is fresh-project-only now
(re-running the whole bundle against an already-migrated project will error on duplicate
policies) — just run the two new files directly.

- **Recall Sprint's real bug**: it wasn't a bug so much as a design gap — the old version
  generated exactly one sequence, then ended, which is what read as "ends after 1 sequence."
  Rebuilt as a real escalating digit-span ladder: starts at 6 items (Warm Up tier; Easy/Medium/
  Hard/Expert start higher), clears a length, the next one is one item longer, keeps going until
  you get one wrong. Score is now "longest length cleared," not "items typed in one pass."
  Quitting mid-ladder still banks your best cleared length rather than discarding it.
- **Elo is now a real, separate, grindable stat** — not the display-only mapping from last
  time. Brain Score (`user_profiles.brain_score`) is unchanged: still a live 0-1000 snapshot of
  current per-game skill, recomputed from scratch every session, shown nowhere anymore. Brain
  Elo (`user_profiles.brain_elo`, new column) only ever moves by a small per-session delta
  (`eloDeltaForSession` in `src/lib/elo.ts`) that shrinks the higher your current tier — the same
  mechanism LoL uses so a "perfect game" is worth 24 points at Iron but only ~5 at Challenger.
  Below 40% of a perfect session, you lose Elo instead of gaining it, so there's real downside
  risk, not just a one-way meter. Tier gaps also grow the higher you climb (100 points to clear
  Iron, 1000+ to clear Grandmaster) — both mechanisms compound, so reaching Challenger is a real
  grind, not a formality. Leaderboard ranking, the dashboard ring/badge, and every game's results
  screen (new "+N Elo" pill) all read/write this new column.
- **Customization parity**: every game now has the same explicit Warm Up/Easy/Medium/Hard/Expert
  tier picker Quick Fire introduced last time — Matrix Puzzle and Go/No-Go didn't have one before
  and now do, purely for consistency (not because either was reported broken).
- **Focus Training "more variation"**: added a per-trial countdown (time pressure) and a
  3-life system, same shape as Quick Fire's pressure mechanic, plus 2 more colors (6 total,
  Purple/Orange added) for a fuller, harder-to-scan choice grid. The core word/ink-conflict rule
  is untouched — that's the actual "Stroop" mechanic and didn't need replacing, just more pressure
  around it.
- **Usernames are now mandatory, not just an opt-in leaderboard nicety**: every account is routed
  through a new `/username` page (enforced in `(app)/layout.tsx`, redirects there if
  `display_name` is still null) before it can reach any other page. Enforced unique
  (case-insensitive) at the DB level via migration 0010 — the server action surfaces "that
  username is taken" on a Postgres unique-violation rather than silently overwriting someone
  else's name. The leaderboard opt-in step no longer asks for a name (it's already set by then);
  it's just a "show up as {username}?" confirmation now.
- **Logo**: reused the exact same 2x2 color-quadrant mark from the generated favicon
  (`src/app/icon.tsx`) as a real component (`src/components/logo-mark.tsx`) — duplicated rather
  than shared, since `icon.tsx` runs through `next/og`'s static image renderer and can't be
  imported into normal React components. Swapped it in for the plain-text "Brain Trainer"
  wordmark in both nav bars and the landing page footer.
- **Questions are procedurally generated, not from a stored bank** — this was a question you
  asked directly, not something implemented; every game's `generate*()` function builds a fresh
  question from a random-number source each time, nothing is pre-written or stored.

Reply with corrections any time — I'll treat silence on an item as "assumption approved" once
we reach the step that depends on it, but will call it out again at that point if it's a
Premium-tier or billing-affecting choice.
