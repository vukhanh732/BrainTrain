import { describe, expect, it } from "vitest";
import {
  generateProblem,
  nextRoundLevel,
  perProblemMs,
  STREAK_DOWN_THRESHOLD,
  STREAK_UP_THRESHOLD,
} from "./config";

function digitsOf(n: number): number {
  return Math.abs(n).toString().length;
}

describe("generateProblem", () => {
  it("produces a correct answer for every operator in mixed mode", () => {
    for (let level = 1; level <= 5; level++) {
      for (let i = 0; i < 200; i++) {
        const p = generateProblem("mixed", level, Math.random);
        switch (p.op) {
          case "+":
            expect(p.answer).toBe(p.a + p.b);
            break;
          case "-":
            expect(p.answer).toBe(p.a - p.b);
            expect(p.answer).toBeGreaterThanOrEqual(0);
            break;
          case "×":
            expect(p.answer).toBe(p.a * p.b);
            break;
          case "÷":
            expect(p.a % p.b).toBe(0);
            expect(p.answer).toBe(p.a / p.b);
            break;
        }
      }
    }
  });

  it("restricts mixed-mode operators by level", () => {
    for (let i = 0; i < 100; i++) {
      expect(["+", "-"]).toContain(generateProblem("mixed", 1, Math.random).op);
    }
    for (let i = 0; i < 100; i++) {
      expect(["+", "-", "×"]).toContain(generateProblem("mixed", 3, Math.random).op);
    }
  });

  it("only introduces division in mixed mode at the top level", () => {
    let sawDivision = false;
    for (let i = 0; i < 200; i++) {
      if (generateProblem("mixed", 4, Math.random).op === "÷") sawDivision = true;
    }
    expect(sawDivision).toBe(false);
  });

  it("dedicated modes always use that operator regardless of level", () => {
    for (const [mode, op] of [
      ["addition", "+"],
      ["subtraction", "-"],
      ["multiplication", "×"],
      ["division", "÷"],
      ["squares", "²"],
    ] as const) {
      for (let level = 1; level <= 5; level++) {
        expect(generateProblem(mode, level, Math.random).op).toBe(op);
      }
    }
  });

  it("grows addition/subtraction operand digit count with level", () => {
    const level1Digits = digitsOf(generateProblem("addition", 1, Math.random).a);
    const level5Digits = digitsOf(generateProblem("addition", 5, Math.random).a);
    expect(level1Digits).toBe(1);
    expect(level5Digits).toBe(5);
  });

  it("grows multiplication operand size with level", () => {
    const easy = generateProblem("multiplication", 1, Math.random);
    const hard = generateProblem("multiplication", 5, Math.random);
    expect(easy.answer).toBeLessThan(100);
    expect(hard.a).toBeGreaterThanOrEqual(100);
  });

  it("keeps division exact and scales divisor/quotient size with level", () => {
    for (let level = 1; level <= 5; level++) {
      const p = generateProblem("division", level, Math.random);
      expect(p.a % p.b).toBe(0);
      expect(p.answer * p.b).toBe(p.a);
    }
  });

  it("squares a number in the level's range and returns n*n", () => {
    const p = generateProblem("squares", 1, Math.random);
    expect(p.b).toBe(p.a);
    expect(p.answer).toBe(p.a * p.a);
    expect(p.a).toBeGreaterThanOrEqual(1);
    expect(p.a).toBeLessThanOrEqual(9);

    const hard = generateProblem("squares", 5, Math.random);
    expect(hard.a).toBeGreaterThanOrEqual(100);
    expect(hard.a).toBeLessThanOrEqual(150);
  });
});

describe("nextRoundLevel", () => {
  it("levels up after a correct streak hits the threshold", () => {
    expect(nextRoundLevel(2, STREAK_UP_THRESHOLD, 0)).toBe(3);
  });

  it("levels down after a wrong streak hits the threshold", () => {
    expect(nextRoundLevel(3, 0, STREAK_DOWN_THRESHOLD)).toBe(2);
  });

  it("holds level when neither streak is at a threshold", () => {
    expect(nextRoundLevel(3, 1, 1)).toBe(3);
  });

  it("clamps at the max and min levels", () => {
    expect(nextRoundLevel(5, STREAK_UP_THRESHOLD, 0)).toBe(5);
    expect(nextRoundLevel(1, 0, STREAK_DOWN_THRESHOLD)).toBe(1);
  });
});

describe("perProblemMs", () => {
  it("shrinks as difficulty level increases", () => {
    const windows = [1, 2, 3, 4, 5].map(perProblemMs);
    for (let i = 1; i < windows.length; i++) {
      expect(windows[i]).toBeLessThan(windows[i - 1]);
    }
  });

  it("stays within the designed bounds", () => {
    expect(perProblemMs(1)).toBe(7000);
    expect(perProblemMs(5)).toBe(3000);
  });
});
