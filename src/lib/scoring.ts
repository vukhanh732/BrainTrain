export const MIN_DIFFICULTY_LEVEL = 1;
export const MAX_DIFFICULTY_LEVEL = 5;

/**
 * Cross-session adaptive difficulty (spec item 6): the level a game starts at next time is based
 * on how the user did last time, not on this session's in-round streaks. Thresholds are an
 * assumption (docs/OPEN_QUESTIONS.md #4) — tune per-game later if playtesting shows a game feels
 * too fast/slow to ramp.
 */
export function nextDifficultyLevel(accuracy: number, currentLevel: number): number {
  if (accuracy >= 0.9) return Math.min(MAX_DIFFICULTY_LEVEL, currentLevel + 1);
  if (accuracy < 0.6) return Math.max(MIN_DIFFICULTY_LEVEL, currentLevel - 1);
  return currentLevel;
}

/**
 * Normalizes one game's performance to a 0-1000 category score so Brain Score can average across
 * games with wildly different raw score units (arithmetic problems vs. reaction time vs. sequence
 * length). Weighted toward accuracy, with difficulty level as a skill-ceiling bonus — documented
 * assumption, see docs/OPEN_QUESTIONS.md #3.
 */
export function categoryScore(accuracy: number, difficultyLevel: number): number {
  const accuracyPart = clamp01(accuracy) * 700;
  const difficultyPart = (clamp(difficultyLevel, MIN_DIFFICULTY_LEVEL, MAX_DIFFICULTY_LEVEL) / MAX_DIFFICULTY_LEVEL) * 300;
  return Math.round(accuracyPart + difficultyPart);
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
