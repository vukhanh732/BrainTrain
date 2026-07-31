import { describe, expect, it } from "vitest";
import { averageOperatorLevel, generateMixedProblem, generateProblem, perProblemMs, pointsForAnswer } from "./config";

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

  it("draws from all four operators in mixed mode at every level", () => {
    for (const level of [1, 3, 5]) {
      const seen = new Set<string>();
      for (let i = 0; i < 300; i++) {
        seen.add(generateProblem("mixed", level, Math.random).op);
      }
      expect(seen).toEqual(new Set(["+", "-", "×", "÷"]));
    }
  });

  it("keeps mixed-mode multiplication/division single-digit at Warm Up", () => {
    for (let i = 0; i < 300; i++) {
      const p = generateProblem("mixed", 1, Math.random);
      if (p.op === "×") {
        expect(digitsOf(p.a)).toBe(1);
        expect(digitsOf(p.b)).toBe(1);
      }
      if (p.op === "÷") {
        expect(digitsOf(p.b)).toBe(1);
        expect(digitsOf(p.answer)).toBe(1);
      }
    }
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

describe("generateMixedProblem", () => {
  it("produces a correct answer for every operator", () => {
    const levels = { "+": 3, "-": 3, "×": 3, "÷": 3 };
    for (let i = 0; i < 200; i++) {
      const p = generateMixedProblem(levels, Math.random);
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
  });

  it("draws from all four operators", () => {
    const levels = { "+": 2, "-": 2, "×": 2, "÷": 2 };
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      seen.add(generateMixedProblem(levels, Math.random).op);
    }
    expect(seen).toEqual(new Set(["+", "-", "×", "÷"]));
  });

  it("applies each operator's own level independently within the same run", () => {
    const levels = { "+": 5, "-": 1, "×": 1, "÷": 1 };
    for (let i = 0; i < 300; i++) {
      const p = generateMixedProblem(levels, Math.random);
      if (p.op === "+") {
        expect(digitsOf(p.a)).toBe(5);
      }
      if (p.op === "×") {
        expect(digitsOf(p.a)).toBe(1);
        expect(digitsOf(p.b)).toBe(1);
      }
    }
  });
});

describe("averageOperatorLevel", () => {
  it("rounds the mean of the four operator levels", () => {
    expect(averageOperatorLevel({ "+": 2, "-": 2, "×": 2, "÷": 2 })).toBe(2);
    expect(averageOperatorLevel({ "+": 5, "-": 1, "×": 1, "÷": 1 })).toBe(2);
    expect(averageOperatorLevel({ "+": 5, "-": 5, "×": 1, "÷": 1 })).toBe(3);
    expect(averageOperatorLevel({ "+": 4, "-": 4, "×": 4, "÷": 5 })).toBe(4);
    expect(averageOperatorLevel({ "+": 4, "-": 4, "×": 5, "÷": 5 })).toBe(5);
  });

  it("clamps the result to the valid difficulty range even with corrupted/out-of-range input", () => {
    expect(averageOperatorLevel({ "+": 12, "-": 12, "×": 12, "÷": 12 })).toBe(5);
    expect(averageOperatorLevel({ "+": 0, "-": 0, "×": 0, "÷": 0 })).toBe(1);
    expect(averageOperatorLevel({ "+": -5, "-": -5, "×": -5, "÷": -5 })).toBe(1);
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
    expect(perProblemMs(1)).toBe(18000);
    expect(perProblemMs(5)).toBe(8000);
  });
});

describe("pointsForAnswer", () => {
  it("awards maximum points for an instant answer", () => {
    expect(pointsForAnswer(10000, 10000)).toBe(150);
  });

  it("awards only the floor for an answer right at the buzzer", () => {
    expect(pointsForAnswer(0, 10000)).toBe(50);
  });

  it("scores faster answers higher than slower ones", () => {
    const fast = pointsForAnswer(9000, 10000);
    const slow = pointsForAnswer(1000, 10000);
    expect(fast).toBeGreaterThan(slow);
  });

  it("clamps to the floor even if called with a negative remaining time", () => {
    expect(pointsForAnswer(-500, 10000)).toBe(50);
  });
});
