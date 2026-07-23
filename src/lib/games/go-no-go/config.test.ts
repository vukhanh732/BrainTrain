import { describe, expect, it } from "vitest";
import { interTrialGapMs, responseWindowMs } from "./config";

describe("responseWindowMs", () => {
  it("shrinks as difficulty level increases", () => {
    const windows = [1, 2, 3, 4, 5].map(responseWindowMs);
    for (let i = 1; i < windows.length; i++) {
      expect(windows[i]).toBeLessThan(windows[i - 1]);
    }
  });

  it("stays within the designed bounds", () => {
    expect(responseWindowMs(1)).toBe(1400);
    expect(responseWindowMs(5)).toBe(800);
  });

  it("never drops below a humanly-fair floor even at max difficulty", () => {
    expect(responseWindowMs(5)).toBeGreaterThanOrEqual(800);
  });
});

describe("interTrialGapMs", () => {
  it("returns a valid [min, max] range with min < max", () => {
    for (let level = 1; level <= 5; level++) {
      const [min, max] = interTrialGapMs(level);
      expect(min).toBeLessThan(max);
    }
  });

  it("shrinks the range as difficulty level increases", () => {
    const [minAtEasiest] = interTrialGapMs(1);
    const [minAtHardest] = interTrialGapMs(5);
    expect(minAtHardest).toBeLessThan(minAtEasiest);
  });

  it("never lets trials come faster than a humanly-fair minimum gap", () => {
    const [minAtHardest] = interTrialGapMs(5);
    expect(minAtHardest).toBeGreaterThanOrEqual(450);
  });
});
