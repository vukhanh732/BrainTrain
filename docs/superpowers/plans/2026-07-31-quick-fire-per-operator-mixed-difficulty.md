# Quick Fire: per-operator difficulty for Mixed mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let players set an independent difficulty tier for each operator (+, −, ×, ÷) used in Quick Fire's Mixed mode, instead of one shared tier for all four.

**Architecture:** `src/lib/games/quick-fire/config.ts` gains a per-operator-aware problem generator (`generateMixedProblem`) and a pure helper to collapse four levels into one recorded difficulty (`averageOperatorLevel`); the existing single-level `generateProblem("mixed", ...)` becomes a thin wrapper around the new function so it stays behaviorally unchanged. `src/app/(app)/games/quick-fire/quick-fire-game.tsx` adds `operatorLevels` state (persisted per-operator to localStorage, same pattern as round duration/lives), swaps the single Tier picker for four per-operator pickers only when Mixed mode is selected, and threads the per-operator levels through problem generation, per-problem timing, and the recorded difficulty/settings for a finished round.

**Tech Stack:** Next.js (React 19, "use client" component), TypeScript, Vitest for `config.ts` unit tests. No component-level test harness exists in this codebase for any game — UI changes are verified manually in the browser per project convention (see AGENTS.md/CLAUDE.md).

## Global Constraints

- Only Mixed mode changes. Single-operator modes (Addition, Subtraction, Multiplication, Division, Squares) keep their existing single tier picker, untouched.
- Mixed mode continues to draw only from +, −, ×, ÷. Squares stay excluded from Mixed.
- Default per-operator level when nothing is saved/selected: level 2 ("Easy").
- Per-operator levels persist to `localStorage` via the existing `loadPersistedNumber`/`savePersistedNumber` helpers (`src/lib/persisted-setting.ts`) — no new persistence helpers.
- `generateProblem("mixed", level, rng)` must remain behaviorally identical to today (all existing tests in `config.test.ts` pass unchanged).
- The recorded `difficultyLevel` for a Mixed-mode round is `Math.round` of the mean of the four operator levels.

---

### Task 1: Per-operator problem generation and difficulty averaging in `config.ts`

**Files:**
- Modify: `src/lib/games/quick-fire/config.ts`
- Test: `src/lib/games/quick-fire/config.test.ts`

**Interfaces:**
- Consumes: existing `generateAddition`, `generateSubtraction`, `generateMultiplication`, `generateDivision`, `MIXED_OPERATORS`, `Problem`, `Operator` (all already defined in `config.ts`).
- Produces (used by Task 2):
  - `export type MixedOperator = "+" | "-" | "×" | "÷";`
  - `export type OperatorLevels = Record<MixedOperator, number>;`
  - `export const DEFAULT_OPERATOR_LEVEL = 2;`
  - `export function generateMixedProblem(levels: OperatorLevels, rng?: () => number): Problem`
  - `export function averageOperatorLevel(levels: OperatorLevels): number`

- [ ] **Step 1: Write the failing tests**

Edit `src/lib/games/quick-fire/config.test.ts`. Change the import line (line 2) to:

```ts
import { averageOperatorLevel, generateMixedProblem, generateProblem, perProblemMs, pointsForAnswer } from "./config";
```

Then add these two new `describe` blocks. Insert them after the closing `});` of the existing `describe("generateProblem", ...)` block (i.e. right before `describe("perProblemMs", ...)`):

```ts
describe("generateMixedProblem", () => {
  it("produces a correct answer for every operator", () => {
    const levels = { "+": 3, "-": 3, "×": 3, "÷": 3 };
    for (let i = 0; i < 200; i++) {
      const p = generateMixedProblem(levels, Math.random);
      switch (p.op) {
        case "+":
          expect(p.answer).toBe(p.a + p.b);
          break;
        case "-":
          expect(p.answer).toBe(p.a - p.b);
          expect(p.answer).toBeGreaterThanOrEqual(0);
          break;
        case "×":
          expect(p.answer).toBe(p.a * p.b);
          break;
        case "÷":
          expect(p.a % p.b).toBe(0);
          expect(p.answer).toBe(p.a / p.b);
          break;
      }
    }
  });

  it("draws from all four operators", () => {
    const levels = { "+": 2, "-": 2, "×": 2, "÷": 2 };
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      seen.add(generateMixedProblem(levels, Math.random).op);
    }
    expect(seen).toEqual(new Set(["+", "-", "×", "÷"]));
  });

  it("applies each operator's own level independently within the same run", () => {
    const levels = { "+": 5, "-": 1, "×": 1, "÷": 1 };
    for (let i = 0; i < 300; i++) {
      const p = generateMixedProblem(levels, Math.random);
      if (p.op === "+") {
        expect(digitsOf(p.a)).toBe(5);
      }
      if (p.op === "×") {
        expect(digitsOf(p.a)).toBe(1);
        expect(digitsOf(p.b)).toBe(1);
      }
    }
  });
});

describe("averageOperatorLevel", () => {
  it("rounds the mean of the four operator levels", () => {
    expect(averageOperatorLevel({ "+": 2, "-": 2, "×": 2, "÷": 2 })).toBe(2);
    expect(averageOperatorLevel({ "+": 5, "-": 1, "×": 1, "÷": 1 })).toBe(2);
    expect(averageOperatorLevel({ "+": 5, "-": 5, "×": 1, "÷": 1 })).toBe(3);
    expect(averageOperatorLevel({ "+": 4, "-": 4, "×": 4, "÷": 5 })).toBe(4);
    expect(averageOperatorLevel({ "+": 4, "-": 4, "×": 5, "÷": 5 })).toBe(5);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- config.test.ts`
Expected: FAIL — `generateMixedProblem` and `averageOperatorLevel` are not exported from `./config` (TypeScript/import error).

- [ ] **Step 3: Implement the types, generator, and averaging helper**

In `src/lib/games/quick-fire/config.ts`, insert this block immediately after the `MODES` array (after line 44, before `export interface Problem {`):

```ts
export type MixedOperator = "+" | "-" | "×" | "÷";
export type OperatorLevels = Record<MixedOperator, number>;

/** Default tier ("Easy") for each operator the first time a player opens Mixed mode, or when
 * nothing is saved in localStorage yet. */
export const DEFAULT_OPERATOR_LEVEL = 2;
```

Then replace the existing `"mixed"` case inside `generateProblem` (lines 91-103 today):

```ts
    case "mixed": {
      const op = MIXED_OPERATORS[Math.floor(rng() * MIXED_OPERATORS.length)];
      switch (op) {
        case "+":
          return generateAddition(level, rng);
        case "-":
          return generateSubtraction(level, rng);
        case "×":
          return generateMultiplication(level, rng);
        default:
          return generateDivision(level, rng);
      }
    }
```

with:

```ts
    case "mixed":
      return generateMixedProblem({ "+": level, "-": level, "×": level, "÷": level }, rng);
```

Then add these two new functions directly after `generateProblem`'s closing `}` (before `function generateAddition`):

```ts
/** Like generateProblem's "mixed" case, but each operator draws from its own difficulty level
 * instead of one shared level — lets a player stay at Medium for +/- while staying at Easy for
 * ×/÷, say. */
export function generateMixedProblem(levels: OperatorLevels, rng: () => number = Math.random): Problem {
  const op = MIXED_OPERATORS[Math.floor(rng() * MIXED_OPERATORS.length)];
  const level = levels[op];
  switch (op) {
    case "+":
      return generateAddition(level, rng);
    case "-":
      return generateSubtraction(level, rng);
    case "×":
      return generateMultiplication(level, rng);
    default:
      return generateDivision(level, rng);
  }
}

/** Collapses four independent operator levels into the single difficulty number recorded for
 * Elo/best-score tracking on a Mixed-mode round. */
export function averageOperatorLevel(levels: OperatorLevels): number {
  const values = Object.values(levels);
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run test -- config.test.ts`
Expected: PASS — all tests in the file, including the pre-existing ones (confirming `generateProblem("mixed", ...)` is unchanged).

- [ ] **Step 5: Commit**

```bash
git add src/lib/games/quick-fire/config.ts src/lib/games/quick-fire/config.test.ts
git commit -m "Add per-operator problem generation for quick-fire Mixed mode"
```

---

### Task 2: Wire per-operator difficulty into the Quick Fire game screen

**Files:**
- Modify: `src/app/(app)/games/quick-fire/quick-fire-game.tsx`

**Interfaces:**
- Consumes (from Task 1): `generateMixedProblem(levels: OperatorLevels, rng?): Problem`, `averageOperatorLevel(levels: OperatorLevels): number`, `DEFAULT_OPERATOR_LEVEL: number`, `type MixedOperator`, `type OperatorLevels`. Also existing `loadPersistedNumber`/`savePersistedNumber` from `src/lib/persisted-setting.ts` and `GameSettingPicker` from `src/components/game-setting-picker.tsx`.
- Produces: no new exports — this is the leaf UI component.

- [ ] **Step 1: Update imports and add module-scope constants**

Replace the import block (current lines 10-23):

```ts
import {
  generateProblem,
  MAX_ENTRY_LENGTH,
  MODES,
  perProblemMs,
  pointsForAnswer,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  STARTING_LIVES,
  STARTING_LIVES_OPTIONS,
  TIER_LABELS,
  type Mode,
  type Problem,
} from "@/lib/games/quick-fire/config";
```

with:

```ts
import {
  averageOperatorLevel,
  DEFAULT_OPERATOR_LEVEL,
  generateMixedProblem,
  generateProblem,
  MAX_ENTRY_LENGTH,
  MODES,
  perProblemMs,
  pointsForAnswer,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  STARTING_LIVES,
  STARTING_LIVES_OPTIONS,
  TIER_LABELS,
  type Mode,
  type MixedOperator,
  type OperatorLevels,
  type Problem,
} from "@/lib/games/quick-fire/config";
```

Then, directly below the existing `const ACCENT_TEXT = "#241000";` line (currently line 36), add:

```ts
const TIER_LEVELS = [1, 2, 3, 4, 5] as const;
const MIXED_OPERATOR_ORDER: MixedOperator[] = ["+", "-", "×", "÷"];
const OPERATOR_STORAGE_KEYS: Record<MixedOperator, string> = {
  "+": "quick-fire:opLevel:add",
  "-": "quick-fire:opLevel:sub",
  "×": "quick-fire:opLevel:mul",
  "÷": "quick-fire:opLevel:div",
};
```

- [ ] **Step 2: Add `operatorLevels` state and ref**

Directly below the existing `const [startingLives, setStartingLives] = useState(STARTING_LIVES);` line, add:

```ts
  const [operatorLevels, setOperatorLevels] = useState<OperatorLevels>({
    "+": DEFAULT_OPERATOR_LEVEL,
    "-": DEFAULT_OPERATOR_LEVEL,
    "×": DEFAULT_OPERATOR_LEVEL,
    "÷": DEFAULT_OPERATOR_LEVEL,
  });
```

Directly below the existing `const startingLivesRef = useRef(startingLives);` line, add:

```ts
  const operatorLevelsRef = useRef(operatorLevels);
```

- [ ] **Step 3: Restore persisted operator levels on mount**

In the mount effect that currently reads:

```ts
  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization — the
    // textbook "synchronize with an external system" effect use case, not derived render state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("quick-fire:roundDurationMs", ROUND_DURATION_MS));
    setStartingLives(loadPersistedNumber("quick-fire:startingLives", STARTING_LIVES));
  }, []);
```

add a third `setOperatorLevels` call so it reads:

```ts
  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization — the
    // textbook "synchronize with an external system" effect use case, not derived render state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("quick-fire:roundDurationMs", ROUND_DURATION_MS));
    setStartingLives(loadPersistedNumber("quick-fire:startingLives", STARTING_LIVES));
    setOperatorLevels({
      "+": loadPersistedNumber(OPERATOR_STORAGE_KEYS["+"], DEFAULT_OPERATOR_LEVEL),
      "-": loadPersistedNumber(OPERATOR_STORAGE_KEYS["-"], DEFAULT_OPERATOR_LEVEL),
      "×": loadPersistedNumber(OPERATOR_STORAGE_KEYS["×"], DEFAULT_OPERATOR_LEVEL),
      "÷": loadPersistedNumber(OPERATOR_STORAGE_KEYS["÷"], DEFAULT_OPERATOR_LEVEL),
    });
  }, []);
```

- [ ] **Step 4: Branch `nextProblem` on mode**

Replace:

```ts
  const nextProblem = useCallback(() => {
    const windowMs = perProblemMs(roundLevelRef.current);
    problemDeadlineRef.current = performance.now() + windowMs;
    problemWindowMsRef.current = windowMs;
    setProblemWindowMs(windowMs);
    setProblemRemainingMs(windowMs);
    setEntry("");
    setProblem(generateProblem(modeRef.current, roundLevelRef.current));
  }, []);
```

with:

```ts
  const nextProblem = useCallback(() => {
    const isMixed = modeRef.current === "mixed";
    const generated = isMixed
      ? generateMixedProblem(operatorLevelsRef.current)
      : generateProblem(modeRef.current, roundLevelRef.current);
    // Mixed problems each carry their own operator's level; generateMixedProblem never returns
    // "²", so this narrowing is safe.
    const level = isMixed ? operatorLevelsRef.current[generated.op as MixedOperator] : roundLevelRef.current;
    const windowMs = perProblemMs(level);
    problemDeadlineRef.current = performance.now() + windowMs;
    problemWindowMsRef.current = windowMs;
    setProblemWindowMs(windowMs);
    setProblemRemainingMs(windowMs);
    setEntry("");
    setProblem(generated);
  }, []);
```

- [ ] **Step 5: Snapshot `operatorLevels` and compute the recorded difficulty in `startRound`**

Replace:

```ts
  function startRound() {
    countsRef.current = { correct: 0, wrong: 0 };
    scoreRef.current = 0;
    roundLevelRef.current = selectedLevel;
    playedLevelRef.current = selectedLevel;
    modeRef.current = selectedMode;
    roundDurationMsRef.current = roundDurationMs;
    startingLivesRef.current = startingLives;
```

with:

```ts
  function startRound() {
    countsRef.current = { correct: 0, wrong: 0 };
    scoreRef.current = 0;
    roundLevelRef.current = selectedLevel;
    modeRef.current = selectedMode;
    operatorLevelsRef.current = operatorLevels;
    playedLevelRef.current = selectedMode === "mixed" ? averageOperatorLevel(operatorLevels) : selectedLevel;
    roundDurationMsRef.current = roundDurationMs;
    startingLivesRef.current = startingLives;
```

- [ ] **Step 6: Include per-operator levels in `settingsUsed`**

Replace:

```ts
        settingsUsed: {
          mode: modeRef.current,
          roundDurationMs: roundDurationMsRef.current,
          startingLives: startingLivesRef.current,
        },
```

with:

```ts
        settingsUsed: {
          mode: modeRef.current,
          roundDurationMs: roundDurationMsRef.current,
          startingLives: startingLivesRef.current,
          ...(modeRef.current === "mixed" ? { operatorLevels: operatorLevelsRef.current } : {}),
        },
```

- [ ] **Step 7: Show per-operator pickers when Mixed is selected**

Replace the Tier picker block:

```tsx
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {TIER_LABELS.map((label, i) => {
                const tierLevel = i + 1;
                const isSelected = selectedLevel === tierLevel;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSelectedLevel(tierLevel)}
                    className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
                    style={{
                      background: isSelected ? ACCENT : "var(--color-surface-raised)",
                      color: isSelected ? ACCENT_TEXT : "var(--color-text-dim)",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
```

with:

```tsx
            {selectedMode === "mixed" ? (
              <div className="mt-1 flex flex-wrap justify-center gap-4">
                {MIXED_OPERATOR_ORDER.map((op) => (
                  <GameSettingPicker
                    key={op}
                    label={op}
                    options={TIER_LEVELS}
                    selected={operatorLevels[op]}
                    onSelect={(lvl) => {
                      const next = { ...operatorLevels, [op]: lvl };
                      setOperatorLevels(next);
                      savePersistedNumber(OPERATOR_STORAGE_KEYS[op], lvl);
                    }}
                    accentColorVar={ACCENT}
                    accentTextColor={ACCENT_TEXT}
                    formatOption={(lvl) => TIER_LABELS[lvl - 1]}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                {TIER_LABELS.map((label, i) => {
                  const tierLevel = i + 1;
                  const isSelected = selectedLevel === tierLevel;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSelectedLevel(tierLevel)}
                      className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
                      style={{
                        background: isSelected ? ACCENT : "var(--color-surface-raised)",
                        color: isSelected ? ACCENT_TEXT : "var(--color-text-dim)",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
```

- [ ] **Step 8: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm run lint`
Expected: no errors. If import ordering is flagged, run `npm run lint -- --fix` and re-check the diff still matches the intended imports.

- [ ] **Step 9: Run the full test suite**

Run: `npm run test`
Expected: PASS — all suites, including `config.test.ts` from Task 1.

- [ ] **Step 10: Manual verification in the browser**

Use the `run` skill (or manually run `npm run dev` and open the app) to check:
1. Navigate to the Quick Fire game, confirm phase is "pre".
2. Select "Mixed" mode — the single Warm Up/Easy/Medium/Hard/Expert row should disappear, replaced by four rows labeled `+`, `-`, `×`, `÷`, each with its own Warm Up..Expert picker, all starting at "Easy".
3. Set `+` and `-` to "Medium", leave `×` and `÷` at "Easy". Start a round; confirm addition/subtraction problems feel like Medium-tier (larger operands, shorter timer) and multiplication/division problems feel like Easy-tier (single/double-digit operands, longer timer) within the same round.
4. Finish or quit the round, return to the pre-round screen, confirm the four operator picks are still Medium/Medium/Easy/Easy (state didn't reset).
5. Reload the page fully; confirm the four picks are still Medium/Medium/Easy/Easy (localStorage persistence).
6. Switch to a single-operator mode (e.g. "Addition") — confirm the single Tier row reappears and behaves exactly as before.
7. Switch back to "Mixed" — confirm the four per-operator rows reappear with the previously saved levels.
8. Play a Mixed round through to Results; confirm no console errors and the round records normally (score/accuracy/best-score update as expected).

- [ ] **Step 11: Commit**

```bash
git add src/app/\(app\)/games/quick-fire/quick-fire-game.tsx
git commit -m "Add per-operator difficulty pickers to quick-fire Mixed mode"
```
