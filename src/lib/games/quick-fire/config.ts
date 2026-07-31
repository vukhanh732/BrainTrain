import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Defaults for round duration and starting lives; players can pick any of the options below via
 * the pre-round pickers. */
export const ROUND_DURATION_MS = 45_000;
export const STARTING_LIVES = 3;
export const MAX_ENTRY_LENGTH = 7;

export const ROUND_DURATION_OPTIONS_MS = [30_000, 45_000, 60_000, 90_000] as const;
export const STARTING_LIVES_OPTIONS = [1, 2, 3, 4, 5] as const;

/** Named tiers (Drill Your Skill-style) so a player can jump straight to a harder level for a
 * single round instead of only ever seeing whatever level the adaptive ramp last left them at. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;

/** Each problem gets its own countdown on top of the overall round clock, but it's a generous
 * safety net against stalling, not the main difficulty lever — that's the operand size per tier.
 * Speed is instead rewarded through pointsForAnswer's bonus, not punished by a tight buzzer. */
export function perProblemMs(level: number): number {
  return lerp(level, 18000, 8000);
}

/** Faster correct answers score more: full bonus for an instant answer, decaying linearly to a
 * guaranteed floor for one that lands right at the buzzer. Wrong/missed answers score 0 (handled
 * by the caller, which never calls this for a miss). */
const MIN_POINTS = 50;
const MAX_BONUS_POINTS = 100;
export function pointsForAnswer(remainingMs: number, windowMs: number): number {
  const fraction = windowMs > 0 ? Math.max(0, Math.min(1, remainingMs / windowMs)) : 0;
  return Math.round(MIN_POINTS + MAX_BONUS_POINTS * fraction);
}

export type Operator = "+" | "-" | "×" | "÷" | "²";

export type Mode = "mixed" | "addition" | "subtraction" | "multiplication" | "division" | "squares";

export const MODES: { id: Mode; label: string }[] = [
  { id: "mixed", label: "Mixed" },
  { id: "addition", label: "Addition" },
  { id: "subtraction", label: "Subtraction" },
  { id: "multiplication", label: "Multiplication" },
  { id: "division", label: "Division" },
  { id: "squares", label: "Squares" },
];

export type MixedOperator = "+" | "-" | "×" | "÷";
export type OperatorLevels = Record<MixedOperator, number>;

/** Default tier ("Easy") for each operator the first time a player opens Mixed mode, or when
 * nothing is saved in localStorage yet. */
export const DEFAULT_OPERATOR_LEVEL = 2;

export interface Problem {
  a: number;
  b: number;
  op: Operator;
  answer: number;
}

/** Mixed mode draws all four operators at every tier — multiplication/division at Warm Up is
 * still easy because MUL_A_DIGITS/MUL_B_DIGITS keep those operands single-digit at level 1; the
 * per-operator digit tables are what actually control difficulty, not which operators appear. */
export const MIXED_OPERATORS: MixedOperator[] = ["+", "-", "×", "÷"];

/** Operand digit-count per level for +/− — a real jump each tier (1 digit → up to 5), not just
 * bigger numbers within the same digit range. */
const ADD_SUB_DIGITS = [1, 2, 3, 4, 5];

/** Multiplication/division scale each operand's digit count independently, since two big
 * operands together is much harder than one — mirrors how mental-math trainers actually ramp
 * (single-digit tables → 2-digit×1-digit → 2×2 → 3×2 → 3×3). */
const MUL_A_DIGITS = [1, 2, 2, 3, 3];
const MUL_B_DIGITS = [1, 1, 2, 2, 3];

/** Squares don't follow a clean "digit count" ramp the way the other operations do — the
 * interesting difficulty range for mental squaring runs from single digits up through
 * 3-digit numbers, so this is expressed directly as [min, max] per level. */
const SQUARE_RANGES: [number, number][] = [
  [1, 9],
  [10, 20],
  [20, 50],
  [50, 99],
  [100, 150],
];

export function generateProblem(mode: Mode, level: number, rng: () => number = Math.random): Problem {
  switch (mode) {
    case "addition":
      return generateAddition(level, rng);
    case "subtraction":
      return generateSubtraction(level, rng);
    case "multiplication":
      return generateMultiplication(level, rng);
    case "division":
      return generateDivision(level, rng);
    case "squares":
      return generateSquare(level, rng);
    case "mixed":
      return generateMixedProblem({ "+": level, "-": level, "×": level, "÷": level }, rng);
  }
}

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
  return clampLevel(Math.round(values.reduce((sum, v) => sum + v, 0) / values.length));
}

function generateAddition(level: number, rng: () => number): Problem {
  const digits = ADD_SUB_DIGITS[clampLevel(level) - 1];
  const a = randDigits(digits, rng);
  const b = randDigits(digits, rng);
  return { a, b, op: "+", answer: a + b };
}

function generateSubtraction(level: number, rng: () => number): Problem {
  const digits = ADD_SUB_DIGITS[clampLevel(level) - 1];
  const a = randDigits(digits, rng);
  const b = 1 + Math.floor(rng() * a);
  return { a, b, op: "-", answer: a - b };
}

function generateMultiplication(level: number, rng: () => number): Problem {
  const lvl = clampLevel(level) - 1;
  const a = randDigits(MUL_A_DIGITS[lvl], rng);
  const b = randDigits(MUL_B_DIGITS[lvl], rng);
  return { a, b, op: "×", answer: a * b };
}

function generateDivision(level: number, rng: () => number): Problem {
  const lvl = clampLevel(level) - 1;
  const b = randDigits(MUL_B_DIGITS[lvl], rng);
  const quotient = randDigits(MUL_A_DIGITS[lvl], rng);
  return { a: b * quotient, b, op: "÷", answer: quotient };
}

function generateSquare(level: number, rng: () => number): Problem {
  const [min, max] = SQUARE_RANGES[clampLevel(level) - 1];
  const n = min + Math.floor(rng() * (max - min + 1));
  return { a: n, b: n, op: "²", answer: n * n };
}

function randDigits(digits: number, rng: () => number): number {
  const min = digits === 1 ? 1 : 10 ** (digits - 1);
  const max = 10 ** digits - 1;
  return min + Math.floor(rng() * (max - min + 1));
}

function lerp(level: number, atMin: number, atMax: number): number {
  const t = (clampLevel(level) - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return Math.round(atMin + (atMax - atMin) * t);
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
