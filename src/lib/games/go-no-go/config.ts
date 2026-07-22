import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Fixed for free-tier users; only game customization (build step 6) can change these. */
export const ROUND_DURATION_MS = 30_000;
export const GO_RATIO = 0.75;

/** Speed is the one difficulty dimension for Go/No-Go: faster flashes, tighter response window. */
export function responseWindowMs(level: number): number {
  return lerp(level, 1400, 650);
}

export function interTrialGapMs(level: number): [number, number] {
  return [lerp(level, 700, 300), lerp(level, 1300, 650)];
}

function lerp(level: number, atMin: number, atMax: number): number {
  const t =
    (clampLevel(level) - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return Math.round(atMin + (atMax - atMin) * t);
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
