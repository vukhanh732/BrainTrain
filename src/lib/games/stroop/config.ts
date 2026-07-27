import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Defaults for round duration and starting lives; players can pick any of the options below via
 * the pre-round pickers. */
export const ROUND_DURATION_MS = 30_000;
export const STARTING_LIVES = 3;

export const ROUND_DURATION_OPTIONS_MS = [20_000, 30_000, 45_000, 60_000] as const;
export const STARTING_LIVES_OPTIONS = [1, 2, 3, 4, 5] as const;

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

export type Instruction = "color" | "word";

export interface Trial {
  word: ColorName;
  inkColor: ColorName;
  /** Which axis the player has to actually respond to this trial — "color" (classic Stroop, tap
   * the ink) or "word" (tap the color the word spells, ignoring its ink). Without this, a player
   * can simply never read the word and the Stroop conflict stops mattering; mixing in "word"
   * trials forces genuine attention to both axes instead of one safe strategy. */
  instruction: Instruction;
}

/** Fraction of trials where the word text conflicts with its ink color — the classic Stroop
 * effect. Ramps from 50% (easy warm-up mix) to 100% (always conflicting) as level increases. */
export function incongruentChance(level: number): number {
  return lerp(level, 0.5, 1);
}

/** Warm Up/Easy stay classic Stroop (always match the ink) so the rule is easy to learn; from
 * Medium up, some trials instead ask you to match the word's meaning, so "just ignore the text"
 * stops being a viable strategy — you have to check which instruction is live every trial. */
const WORD_INSTRUCTION_CHANCE = [0, 0, 0.25, 0.4, 0.5];

export function wordInstructionChance(level: number): number {
  return WORD_INSTRUCTION_CHANCE[clampLevel(level) - 1];
}

/** Per-trial time pressure, on top of the overall round clock — mirrors Quick Fire's
 * per-problem countdown. Missing the window counts as a wrong answer and costs a life. */
export function perTrialMs(level: number): number {
  return Math.round(lerp(level, 3200, 1300));
}

export function generateTrial(level: number, rng: () => number = Math.random): Trial {
  const inkColor = COLORS[Math.floor(rng() * COLORS.length)].name;
  const incongruent = rng() < incongruentChance(level);
  const instruction: Instruction = rng() < wordInstructionChance(level) ? "word" : "color";

  if (!incongruent) {
    return { word: inkColor, inkColor, instruction };
  }

  const otherColors = COLORS.map((c) => c.name).filter((name) => name !== inkColor);
  const word = otherColors[Math.floor(rng() * otherColors.length)];
  return { word, inkColor, instruction };
}

/** The color a correct tap must match for this trial, given its instruction. */
export function targetColor(trial: Trial): ColorName {
  return trial.instruction === "word" ? trial.word : trial.inkColor;
}

function lerp(level: number, atMin: number, atMax: number): number {
  const t = (clampLevel(level) - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return atMin + (atMax - atMin) * t;
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
