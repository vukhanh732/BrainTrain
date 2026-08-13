import { describe, expect, it } from "vitest";
import { generatePassage, typingMetrics } from "./config";

describe("generatePassage", () => {
  it("returns the requested number of words", () => {
    const passage = generatePassage({
      wordCount: 25,
      difficulty: 1,
      punctuation: false,
      numbers: false,
      rng: () => 0.25,
    });

    expect(passage.split(" ")).toHaveLength(25);
    expect(passage).toMatch(/^[a-z ]+$/);
  });

  it("adds punctuation and numbers when enabled", () => {
    const passage = generatePassage({
      wordCount: 30,
      difficulty: 5,
      punctuation: true,
      numbers: true,
      rng: () => 0.5,
    });

    expect(passage).toMatch(/[.!?,;:]/);
    expect(passage).toMatch(/\b\d+\b/);
  });
});

describe("typingMetrics", () => {
  it("calculates live words per minute and keystroke accuracy", () => {
    const result = typingMetrics("hello world", "hello world", 60_000, 12, 11);

    expect(result.matchedCharacters).toBe(11);
    expect(result.wpm).toBe(2);
    expect(result.rawWpm).toBe(2);
    expect(result.accuracy).toBeCloseTo(11 / 12);
  });

  it("does not count incorrect visible characters toward WPM", () => {
    const result = typingMetrics("hxllo", "hello", 12_000, 5, 4);

    expect(result.matchedCharacters).toBe(4);
    expect(result.wpm).toBe(4);
    expect(result.accuracy).toBe(0.8);
  });
});
