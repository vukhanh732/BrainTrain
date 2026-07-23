import { describe, expect, it } from "vitest";
import {
  choiceCountForLevel,
  COLOR_VARS,
  COUNTS,
  generatePuzzle,
  GRID_SIZE,
  SHAPES,
  usesColor,
} from "./config";

describe("generatePuzzle", () => {
  it("keeps shape constant per column and count constant per row", () => {
    const { grid } = generatePuzzle(2, Math.random);
    expect(grid).toHaveLength(9);
    expect(grid[8]).toBeNull();

    for (let col = 0; col < GRID_SIZE; col++) {
      const shapesInColumn = new Set(
        [0, 1, 2].map((row) => grid[row * GRID_SIZE + col]?.shape).filter(Boolean)
      );
      expect(shapesInColumn.size).toBe(1);
    }
    for (let row = 0; row < GRID_SIZE; row++) {
      const countsInRow = new Set(
        [0, 1, 2].map((col) => grid[row * GRID_SIZE + col]?.count).filter(Boolean)
      );
      expect(countsInRow.size).toBe(1);
    }
  });

  it("puts a rule-satisfying cell among the choices at correctIndex", () => {
    const { grid, choices, correctIndex } = generatePuzzle(2, Math.random);
    const colShape = grid[2]?.shape; // row0,col2 shares the missing cell's column
    const rowCount = grid[6]?.count; // row2,col0 shares the missing cell's row
    const correct = choices[correctIndex];
    expect(correct.shape).toBe(colShape);
    expect(correct.count).toBe(rowCount);
  });

  it("never repeats a choice", () => {
    for (let level = 1; level <= 5; level++) {
      const { choices } = generatePuzzle(level, Math.random);
      const keys = choices.map((c) => `${c.shape}-${c.count}-${c.colorIndex}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("only varies color from level 3 up", () => {
    const easy = generatePuzzle(1, Math.random);
    expect(easy.useColor).toBe(false);
    easy.grid.forEach((c) => expect(c?.colorIndex ?? 0).toBe(0));

    const hard = generatePuzzle(4, Math.random);
    expect(hard.useColor).toBe(true);
  });

  it("returns exactly choiceCountForLevel(level) choices", () => {
    for (let level = 1; level <= 5; level++) {
      expect(generatePuzzle(level, Math.random).choices).toHaveLength(choiceCountForLevel(level));
    }
  });
});

describe("usesColor", () => {
  it("turns on starting at level 3", () => {
    expect(usesColor(1)).toBe(false);
    expect(usesColor(2)).toBe(false);
    expect(usesColor(3)).toBe(true);
    expect(usesColor(5)).toBe(true);
  });
});

describe("choiceCountForLevel", () => {
  it("grows from 4 to 6 as level increases", () => {
    expect(choiceCountForLevel(1)).toBe(4);
    expect(choiceCountForLevel(3)).toBe(5);
    expect(choiceCountForLevel(5)).toBe(6);
  });
});

describe("static config", () => {
  it("has 3 shapes, 3 counts, and 3 color vars", () => {
    expect(SHAPES).toHaveLength(3);
    expect(COUNTS).toHaveLength(3);
    expect(COLOR_VARS).toHaveLength(3);
  });
});
