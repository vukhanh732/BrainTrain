# Quick Fire: per-operator difficulty for Mixed mode

## Problem

In the Quick Fire (mental maths) game, Mixed mode applies one shared difficulty
tier (Warm Up / Easy / Medium / Hard / Expert) to every operator drawn during
the round. A player who is strong at addition/subtraction but weak at
multiplication/division has no way to practice both at the level that suits
each — they either play the whole round too easy (to accommodate their
weakest operator) or too hard (to match their strongest).

## Goal

Let a player set an independent difficulty tier for each of the four
operators used in Mixed mode (+, −, ×, ÷), so a single round can mix, e.g.,
addition and subtraction at Medium with multiplication and division at Easy.

## Scope

- Applies only to Mixed mode. Single-operator modes (Addition, Subtraction,
  Multiplication, Division, Squares) are unchanged — they already have exactly
  one operator, so a single tier picker is sufficient.
- Mixed mode continues to draw only from +, −, ×, ÷. Squares remain excluded
  from Mixed, unchanged from today.

## Data model (`src/lib/games/quick-fire/config.ts`)

- Add `MixedOperator = "+" | "-" | "×" | "÷"`.
- Add `OperatorLevels = Record<MixedOperator, number>`.
- Add `generateMixedProblem(levels: OperatorLevels, rng = Math.random): Problem`:
  picks a random operator from the existing `MIXED_OPERATORS` pool, then
  generates that operator's problem using `levels[op]` as the difficulty
  level (instead of one shared level for all operators).
- Refactor the existing `"mixed"` branch of `generateProblem(mode, level,
  rng)` to call `generateMixedProblem` with all four operators set to the
  same `level` value. This keeps `generateProblem("mixed", level, rng)`
  behaviorally identical to today (all existing tests continue to pass
  unchanged) while expressing it as a special case of the new, more general
  function.

## UI (`src/app/(app)/games/quick-fire/quick-fire-game.tsx`)

- New state: `operatorLevels: OperatorLevels`, defaulting to `{ "+": 2, "-":
  2, "×": 2, "÷": 2 }` (tier level 2 = "Easy").
- When `selectedMode === "mixed"`, the pre-round screen replaces the single
  Tier pill-row with four `GameSettingPicker` rows, one per operator (+, −,
  ×, ÷), each offering the same five tier options (Warm Up…Expert,
  levels 1–5) and independently selectable. This reuses the
  `GameSettingPicker` component already used for Round length and Lives.
- For every other mode, the existing single Tier pill-row (driven by
  `selectedLevel`) is unchanged.

## Persistence

- Each operator's chosen level is saved to `localStorage` individually via
  the existing `loadPersistedNumber` / `savePersistedNumber` helpers under
  keys `quick-fire:opLevel:add`, `quick-fire:opLevel:sub`,
  `quick-fire:opLevel:mul`, `quick-fire:opLevel:div`. No new persistence
  helper code is needed. Values are restored on mount, alongside the
  existing round-duration/lives restoration effect. Missing/invalid values
  fall back to level 2 (Easy), matching the default above.

## Round logic

- `nextProblem()` branches on mode:
  - Mixed: calls `generateMixedProblem(operatorLevelsRef.current)`, then
    derives the per-problem timer window (`perProblemMs`) from *that
    specific problem's operator's* level — e.g. an Easy addition problem
    gets more time than a Medium subtraction problem drawn immediately
    after it in the same round.
  - All other modes: unchanged, uses `roundLevelRef.current` as today.
- `operatorLevelsRef` mirrors `operatorLevels` state and is snapshotted into
  the ref at `startRound()`, matching the existing pattern for
  `modeRef`/`roundDurationMsRef`/`startingLivesRef` (state can change on the
  pre-round screen; the ref locks in what's used for the actual round).
- The `difficultyLevel` recorded via `recordGameSession` (used for
  Elo/best-score tracking) is:
  - Mixed mode: the rounded average of the four operator levels.
  - All other modes: `selectedLevel`, unchanged.
- `settingsUsed` passed to `recordGameSession` includes `operatorLevels`
  when the mode is Mixed (in addition to the existing `mode`,
  `roundDurationMs`, `startingLives` fields), so the specific per-operator
  configuration used is inspectable later.

## Testing

Add cases to `config.test.ts` covering `generateMixedProblem`:
- Produces a correct answer for every operator, across a range of
  per-operator level combinations.
- Still draws from all four operators over many draws.
- Respects independent levels per operator within the same run — e.g. with
  addition pinned to level 5 and multiplication pinned to level 1 in the
  same `levels` map, addition problems come out 5-digit while
  multiplication problems stay single-digit, in the same batch of draws.

## Out of scope

- No changes to single-operator modes' UI or logic.
- No changes to Squares or its exclusion from Mixed mode.
- No backend/schema changes — `settingsUsed` is already a free-form
  `Record<string, unknown>` column.
