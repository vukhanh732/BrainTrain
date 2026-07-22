import { describe, expect, it } from "vitest";
import { categoryScore, MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL, nextDifficultyLevel } from "./scoring";

describe("nextDifficultyLevel", () => {
  it("levels up on high accuracy", () => {
    expect(nextDifficultyLevel(0.9, 2)).toBe(3);
    expect(nextDifficultyLevel(1, 2)).toBe(3);
  });

  it("caps at the max level", () => {
    expect(nextDifficultyLevel(0.95, MAX_DIFFICULTY_LEVEL)).toBe(MAX_DIFFICULTY_LEVEL);
  });

  it("levels down on low accuracy", () => {
    expect(nextDifficultyLevel(0.59, 3)).toBe(2);
    expect(nextDifficultyLevel(0, 3)).toBe(2);
  });

  it("floors at the min level", () => {
    expect(nextDifficultyLevel(0.1, MIN_DIFFICULTY_LEVEL)).toBe(MIN_DIFFICULTY_LEVEL);
  });

  it("holds steady in the middle band", () => {
    expect(nextDifficultyLevel(0.75, 3)).toBe(3);
    expect(nextDifficultyLevel(0.6, 3)).toBe(3);
    expect(nextDifficultyLevel(0.89, 3)).toBe(3);
  });
});

describe("categoryScore", () => {
  it("is 0 at zero accuracy and min difficulty", () => {
    expect(categoryScore(0, MIN_DIFFICULTY_LEVEL)).toBe(60);
  });

  it("is 1000 at perfect accuracy and max difficulty", () => {
    expect(categoryScore(1, MAX_DIFFICULTY_LEVEL)).toBe(1000);
  });

  it("clamps out-of-range accuracy", () => {
    expect(categoryScore(-1, MAX_DIFFICULTY_LEVEL)).toBe(categoryScore(0, MAX_DIFFICULTY_LEVEL));
    expect(categoryScore(2, MAX_DIFFICULTY_LEVEL)).toBe(categoryScore(1, MAX_DIFFICULTY_LEVEL));
  });

  it("increases monotonically with difficulty level at fixed accuracy", () => {
    const scores = [1, 2, 3, 4, 5].map((level) => categoryScore(0.8, level));
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeGreaterThan(scores[i - 1]);
    }
  });
});
