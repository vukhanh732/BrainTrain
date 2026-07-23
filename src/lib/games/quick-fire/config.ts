import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Fixed for free-tier users; only game customization (build step 6) can change these. */
export const ROUND_DURATION_MS = 45_000;
export const STARTING_LIVES = 3;
export const MAX_ENTRY_LENGTH = 7;

/** In-round ramp only — separate from the cross-session adaptive level (see docs/OPEN_QUESTIONS.md #3). */
export const STREAK_UP_THRESHOLD = 3;
export const STREAK_DOWN_THRESHOLD = 2;

/** Named tiers (Drill Your Skill-style) so a player can jump straight to a harder level for a
 * single round instead of only ever seeing whatever level the adaptive ramp last left them at. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;

/** Survival-style time pressure: each problem gets its own shrinking countdown on top of the
 * overall round clock, so higher levels feel meaningfully more intense, not just numerically
 * bigger operands. Missing the window counts as a wrong answer. */
export function perProblemMs(level: number): number {
  return lerp(level, 7000, 3000);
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

export interface Problem {
  a: number;
  b: number;
  op: Operator;
  answer: number;
}

const OPERATORS_BY_LEVEL: Operator[][] = [
  ["+", "-"],
  ["+", "-"],
  ["+", "-", "×"],
  ["+", "-", "×"],
  ["+", "-", "×", "÷"],
];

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

/** Bumps the in-round difficulty after N correct/wrong answers in a row; clamped to the normal level range. */
export function nextRoundLevel(currentLevel: number, correctStreak: number, wrongStreak: number): number {
  if (correctStreak > 0 && correctStreak % STREAK_UP_THRESHOLD === 0) {
    return Math.min(MAX_DIFFICULTY_LEVEL, currentLevel + 1);
  }
  if (wrongStreak > 0 && wrongStreak % STREAK_DOWN_THRESHOLD === 0) {
    return Math.max(MIN_DIFFICULTY_LEVEL, currentLevel - 1);
  }
  return currentLevel;
}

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
    case "mixed": {
      const ops = OPERATORS_BY_LEVEL[clampLevel(level) - 1];
      const op = ops[Math.floor(rng() * ops.length)];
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
  }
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
