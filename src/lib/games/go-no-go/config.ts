import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Default round duration; players can pick any of the options below via the pre-round picker.
 * GO_RATIO stays fixed for everyone: it's a trial-mix balance knob, not something a player would
 * want to tune themselves. */
export const ROUND_DURATION_MS = 30_000;
export const GO_RATIO = 0.75;

export const ROUND_DURATION_OPTIONS_MS = [20_000, 30_000, 45_000, 60_000] as const;

/** Same explicit start-at-a-chosen-difficulty picker every other game has. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;

/** Speed is the one difficulty dimension for Go/No-Go: faster flashes, tighter response window.
 * The floor here used to be 650ms with a 300ms minimum gap between trials — fast enough that
 * trials could overlap the previous one's reaction time, which read as "not humanly possible"
 * rather than "hard." Both floors are raised to stay within normal choice-reaction-time territory
 * even at max difficulty. */
export function responseWindowMs(level: number): number {
  return lerp(level, 1400, 800);
}

export function interTrialGapMs(level: number): [number, number] {
  return [lerp(level, 700, 450), lerp(level, 1300, 900)];
}

function lerp(level: number, atMin: number, atMax: number): number {
  const t =
    (clampLevel(level) - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return Math.round(atMin + (atMax - atMin) * t);
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
