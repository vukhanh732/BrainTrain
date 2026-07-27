import { describe, expect, it } from "vitest";
import { COLORS, generateTrial, incongruentChance, perTrialMs, targetColor, wordInstructionChance } from "./config";

describe("incongruentChance", () => {
  it("ramps from 0.5 to 1 across the level range", () => {
    expect(incongruentChance(1)).toBe(0.5);
    expect(incongruentChance(5)).toBe(1);
  });

  it("increases monotonically with level", () => {
    const chances = [1, 2, 3, 4, 5].map(incongruentChance);
    for (let i = 1; i < chances.length; i++) {
      expect(chances[i]).toBeGreaterThan(chances[i - 1]);
    }
  });
});

describe("generateTrial", () => {
  it("forces a congruent trial when the incongruency roll fails", () => {
    // rng() is called for: ink color, incongruency check (>= chance => congruent), instruction.
    const rng = (() => {
      const values = [0, 0.999, 0.999];
      let i = 0;
      return () => values[i++];
    })();
    const trial = generateTrial(3, rng);
    expect(trial.word).toBe(trial.inkColor);
  });

  it("forces an incongruent trial when the incongruency roll succeeds", () => {
    // rng() is called for: ink color, incongruency check, instruction, then word pick.
    const rng = (() => {
      const values = [0, 0, 0.999, 0];
      let i = 0;
      return () => values[i++];
    })();
    const trial = generateTrial(3, rng);
    expect(trial.word).not.toBe(trial.inkColor);
  });

  it("always produces valid color names", () => {
    const names = COLORS.map((c) => c.name);
    for (let i = 0; i < 100; i++) {
      const trial = generateTrial(3, Math.random);
      expect(names).toContain(trial.word);
      expect(names).toContain(trial.inkColor);
      expect(["color", "word"]).toContain(trial.instruction);
    }
  });
});

describe("wordInstructionChance", () => {
  it("never asks for the word at Warm Up or Easy", () => {
    expect(wordInstructionChance(1)).toBe(0);
    expect(wordInstructionChance(2)).toBe(0);
  });

  it("ramps up from Medium onward", () => {
    expect(wordInstructionChance(3)).toBeGreaterThan(0);
    expect(wordInstructionChance(5)).toBeGreaterThan(wordInstructionChance(3));
  });
});

describe("targetColor", () => {
  it("targets the ink color for a color instruction", () => {
    expect(targetColor({ word: "Red", inkColor: "Blue", instruction: "color" })).toBe("Blue");
  });

  it("targets the word for a word instruction", () => {
    expect(targetColor({ word: "Red", inkColor: "Blue", instruction: "word" })).toBe("Red");
  });
});

describe("perTrialMs", () => {
  it("shrinks as difficulty level increases", () => {
    const windows = [1, 2, 3, 4, 5].map(perTrialMs);
    for (let i = 1; i < windows.length; i++) {
      expect(windows[i]).toBeLessThan(windows[i - 1]);
    }
  });

  it("stays within the designed bounds", () => {
    expect(perTrialMs(1)).toBe(3200);
    expect(perTrialMs(5)).toBe(1300);
  });
});

describe("COLORS", () => {
  it("has 6 distinct colors for real variation", () => {
    expect(COLORS).toHaveLength(6);
    expect(new Set(COLORS.map((c) => c.name)).size).toBe(6);
  });
});
