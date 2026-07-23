import { describe, expect, it } from "vitest";
import { COLORS, generateTrial, incongruentChance, perTrialMs } from "./config";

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
    // First rng() call picks the ink color, second decides incongruency (returns >= chance => congruent).
    const rng = (() => {
      const values = [0, 0.999];
      let i = 0;
      return () => values[i++];
    })();
    const trial = generateTrial(3, rng);
    expect(trial.word).toBe(trial.inkColor);
  });

  it("forces an incongruent trial when the incongruency roll succeeds", () => {
    const rng = (() => {
      const values = [0, 0, 0];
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
    }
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
