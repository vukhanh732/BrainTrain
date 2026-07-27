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

## Quick Fire tuning, Brain Elo stakes, per-mode ladder starts, Focus variation, game customization (2026-07-24)

- **Quick Fire's Warm Up ramping into hard problems mid-round**: the actual bug was an in-round
  streak-based auto-escalation (`nextRoundLevel`) that bumped the difficulty level up every 3
  correct answers in a row, completely ignoring the tier you picked — 3 easy Warm Up answers in a
  row (trivial) silently ramped you to Hard/Expert within the same round. Removed it entirely; a
  round now stays pinned at whichever tier you picked for its whole duration. Cross-session
  progression (which tier you start at *next* time) still comes from `nextDifficultyLevel()`
  (`scoring.ts`), unchanged.
- **Quick Fire redesign**: dropped the tight per-problem countdown in favor of a generous safety-
  net window (18s down to 8s by tier, was 7s-3s) plus real speed-bonus scoring — instant answers
  score up to 150 points, answers right at the buzzer still score a 50-point floor
  (`pointsForAnswer()`). Typing the correct answer now auto-advances immediately, no `✓` press
  needed (matches Drill Your Skill). Mixed mode now draws all four operators at every tier
  (including Warm Up), relying on the existing per-operator digit tables to keep `×`/`÷` easy at
  low levels (single-digit at Warm Up) rather than gating operators by tier.
- **Brain Elo now has a real difficulty-stakes multiplier**, not just the indirect nudge from
  Brain Score's blended categoryScore. `eloDeltaForSession()` signature changed from
  `(categoryScore, currentElo)` to `(accuracy, difficultyLevel, currentElo)`: accuracy alone
  decides whether a session gains or loses Elo (40% threshold, same as before), and
  `difficultyMultiplier(difficultyLevel)` (0.5x at Warm Up up to 1.8x at Expert) scales the
  *magnitude* of that gain or loss on top. A flawless Warm Up round can no longer out-earn a solid
  Expert round — picking a harder tier is now a real risk/reward choice, not just a slightly
  bigger accuracy bonus. Brain Score's own `categoryScore()` formula is untouched.
- **Recall Sprint's per-mode starting length**: Cards, Images, and Names & Faces now start the
  ladder 2 rungs below Numbers at the same tier (e.g. Warm Up: Numbers start at 6, the other three
  start at 4) — a card/image/name is a compound symbol (out of 52/30/30 possibilities) that takes
  more real encoding effort than a single familiar digit, which is what made "cards starting at 6"
  feel disproportionately hard next to numbers at the same length.
- **Focus Training (Stroop) "still easy if you just ignore the word"**: added a second instruction
  axis — from Medium up, some trials now ask you to tap the color the *word* spells instead of the
  ink color, shown via a "TAP THE WORD" / "TAP THE INK COLOR" badge each trial
  (`wordInstructionChance()`, 0% at Warm Up/Easy ramping to 50/50 at Expert). This closes the
  "never read the text" strategy that made the pure ink-matching version beatable by rote scanning.
  The classic ink/word conflict itself (`incongruentChance`) is unchanged.
- **Number pad inconsistency**: Recall Sprint's Numbers mode used an odd 4-column grid (0 ended up
  stranded next to the Undo button). Switched it to the exact same 3-column calculator layout
  Quick Fire uses (1-9, then ⌫/0/blank on the last row) so digit entry feels identical in both
  games. Cards/Images/Names & Faces keep the flexible 4-column tile grid, since those aren't a
  fixed 0-9 digit set.
- **Game customization (build step 6)**: every game's pre-round screen now shows extra pickers for
  premium accounts, gated by `getSubscriptionStatus()` passed down from each `page.tsx` as
  `isPremium` — free accounts see a small "customizable on Premium" teaser in the same spot
  instead. What's customizable per game, and why:
  - **Quick Fire, Stroop Test**: round length (both) and starting lives (both) — these were
    already flagged `// Fixed for free-tier users` in the config files from earlier sessions.
  - **Go/No-Go, Matrix Puzzle**: round length only — neither has a "lives" concept.
    Go/No-Go's `GO_RATIO` (go vs. no-go trial mix) was also flagged customizable in an earlier
    comment but I left it fixed for everyone: it's a trial-balance knob, not something a player
    would obviously want to tune themselves, and exposing it didn't seem worth the added surface
    without a concrete request for it.
  - **Recall Sprint**: has no fixed round duration (it's a ladder that runs until you fail), so its
    knob is pace instead — Relaxed/Standard/Brisk multiplies `memorizeMsForLength()`'s output
    (1.3x/1x/0.75x).
  - **Enforcement is UI-gating only, not server-enforced per session** — deliberately. Brain Elo
    and Brain Score both derive from accuracy + difficulty tier alone (`categoryScore()`,
    `eloDeltaForSession()`), never from round duration, lives, or pace, so a free user hypothetically
    forcing a custom value via devtools wouldn't gain any unfair scoring/ranking advantage — there's
    nothing to cheat. This matches how the tier picker itself already works (client-controlled,
    trusted because the scoring math doesn't depend on it).
  - **Persistence is localStorage, not a DB column** — for the same reason: nothing fairness-
    sensitive depends on these values, so there was no reason to add a migration/table for them.
    Each game reads its saved preference once on mount (only for premium accounts) and writes on
    every picker interaction.
  - Every game's `settingsUsed` (the existing `game_sessions.settings_used` jsonb column) is now
    actually populated with whatever was played, for future Insights use — it was reserved for
    this but unused until now.
- **Streaks (build step 7)**: already fully built when I checked — `src/lib/streaks.ts` (current/
  longest streak, weekly-refill freeze, unit-tested) and the dashboard's Streak card (premium-
  gated: `PRO_BADGE` for free, real numbers for premium) were both complete from an earlier
  session. No further work was needed here; I only relabeled the dashboard's upgrade-card bullet
  from "Custom difficulty" (misleading now that difficulty tiers are free for everyone) to "Custom
  round settings" to match what's actually gated.

## Free-forever pivot, Buy Me a Coffee link, Insights build (2026-07-25)

You said to drop the premium tier entirely and go free-forever with an optional donation link,
then asked for a very detailed Insights feature and to finish everything while you slept. No
further questions asked — proceeded on judgment calls, logged here:

- **Everything premium-gated is now free for everyone**: streaks, per-game customization
  (round length/lives/pace), and Insights. Earlier code had `getSubscriptionStatus()` forced to
  always return `"premium"` as a temporary preview flag (see the 2026-07-23 entry above) —
  that flag and `src/lib/subscription.ts` are now deleted outright rather than left in place,
  since there's no plan for a paid tier to ever flip it back.
- **Stripe/Resend removed from the plan** — the original spec's build steps 5 (Stripe) and 8
  (email reminders) are dropped, not deferred. `docs/SETUP.md` and `.env.local.example` no
  longer mention Stripe or Resend. Email reminders specifically were never built and aren't
  planned; say the word if you want them back as a non-billing feature.
- **`buy_me_a_coffee` link**: added as `<CoffeeLink />` (`src/components/coffee-link.tsx`),
  gated on `NEXT_PUBLIC_BUY_ME_A_COFFEE_URL` being set — renders nothing until you provide a
  real URL, since I can't fabricate one for you (see `.env.local.example`). Shown in the app
  nav, the landing page nav, and the landing page footer.
- **Landing page premium section** (`src/app/page.tsx`) rewritten: the old "Premium" marketing
  section with PRO badges and gold-bordered cards is now a plain "ALL INCLUDED" section listing
  Brain Elo, Streaks & freezes, Detailed insights, and Global leaderboard as things every account
  already has — no upgrade framing anywhere. The gold gradient CSS tokens (`--color-premium-from/
  to`) are kept as-is; they're a reusable "top-tier/shiny" design token (used for the Challenger
  Elo tier and new-personal-best star), unrelated to the removed business-model concept.
- **`subscriptions` table/migration left in place** — dropping a DB table felt like a more
  destructive action than what was asked ("remove gating," not "drop schema"), and it's inert
  (nothing reads/writes it anymore). Fine to drop later via a new migration if you want the
  schema fully clean.
- **Insights** (`/insights`, `src/lib/insights.ts`): built as detailed per-game stats (matching
  each game's own in-round stats screens) plus a whole-profile overview, and ranked improvement
  suggestions, computed entirely from existing `game_sessions` rows plus a chronological replay
  of `eloDeltaForSession` for an Elo-over-time chart — no new DB columns or migration needed.
  Charts are hand-built inline SVG (matching the dashboard's existing `ProgressRing` pattern)
  rather than adding a charting library dependency mid-pivot. See the code for the exact stat
  set; ping me if you want a stat that's missing.

- **Verification done, one thing needs your attention**: `npx tsc --noEmit`, `npx eslint src`,
  and `npx vitest run` (124 tests, including 23 new ones for `src/lib/insights.ts`) all pass
  clean. The dev server starts and every route (landing, dashboard, insights, leaderboard,
  settings) responds without a server error. I could **not** complete a full logged-in browser
  smoke test of Insights, though: creating a test user via the Supabase Admin API
  (`supabase.auth.admin.createUser`, the same approach that worked on 2026-07-22) now fails with
  `AuthApiError: invalid JWT ... unrecognized JWT kid`, while a plain `GET` to the admin users
  endpoint with the same secret key succeeds — this points at a **project-side JWT signing keys
  issue in your Supabase dashboard** (Authentication → JWT Keys), not a code bug; nothing in this
  session touched auth/JWT config. Worth checking there before assuming sign-up/login are fully
  healthy — I verified via code review and the full unit test suite instead, but a real
  logged-in pass through `/insights` (and general login) is worth doing once you're back.

Reply with corrections any time — I'll treat silence on an item as "assumption approved" once
we reach the step that depends on it.
