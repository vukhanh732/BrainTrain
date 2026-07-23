import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

export const ROUND_DURATION_MS = 30_000;
export const STARTING_LIVES = 3;

/** Named tiers matching the picker every other game now has, so a round can be started at a
 * chosen difficulty instead of only ever whatever the adaptive ramp last left it at. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;

/** 6 colors instead of the original 4 — more decoys per trial and a fuller 2x3 choice grid,
 * the "more variation" ask, while staying within the classic Stroop task's small fixed palette
 * (unlike the game's other axis, ink/word conflict, adding too many colors makes trials slower
 * to scan rather than harder to resist, so this stays fixed rather than scaling with level). */
export const COLORS = [
  { name: "Red", hex: "#E5484D" },
  { name: "Blue", hex: "#3E7BFA" },
  { name: "Green", hex: "#3EC15A" },
  { name: "Yellow", hex: "#F5C518" },
  { name: "Purple", hex: "#A855F7" },
  { name: "Orange", hex: "#F97316" },
] as const;

export type ColorName = (typeof COLORS)[number]["name"];

export interface Trial {
  word: ColorName;
  inkColor: ColorName;
}

/** Fraction of trials where the word text conflicts with its ink color — the classic Stroop
 * effect. Ramps from 50% (easy warm-up mix) to 100% (always conflicting) as level increases. */
export function incongruentChance(level: number): number {
  return lerp(level, 0.5, 1);
}

/** Per-trial time pressure, on top of the overall round clock — mirrors Quick Fire's
 * per-problem countdown. Missing the window counts as a wrong answer and costs a life. */
export function perTrialMs(level: number): number {
  return Math.round(lerp(level, 3200, 1300));
}

export function generateTrial(level: number, rng: () => number = Math.random): Trial {
  const inkColor = COLORS[Math.floor(rng() * COLORS.length)].name;
  const incongruent = rng() < incongruentChance(level);

  if (!incongruent) {
    return { word: inkColor, inkColor };
  }

  const otherColors = COLORS.map((c) => c.name).filter((name) => name !== inkColor);
  const word = otherColors[Math.floor(rng() * otherColors.length)];
  return { word, inkColor };
}

function lerp(level: number, atMin: number, atMax: number): number {
  const t = (clampLevel(level) - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return atMin + (atMax - atMin) * t;
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
