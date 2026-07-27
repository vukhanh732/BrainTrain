import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

/** Default round duration; players can pick any of the options below via the pre-round picker. */
export const ROUND_DURATION_MS = 45_000;
export const GRID_SIZE = 3;

export const ROUND_DURATION_OPTIONS_MS = [30_000, 45_000, 60_000, 90_000] as const;

/** Same explicit start-at-a-chosen-difficulty picker every other game has. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;

/** A plain square only has 2 visually-distinguishable rotation states (axis-aligned vs.
 * diamond) — rotating it in fine-grained steps made the old puzzle unsolvable by eye, which is
 * the actual bug behind "this game is broken". Real Raven's-matrices-style generators vary
 * independent attributes (shape, count, color) across the grid instead — that's the model here:
 * shape is constant per column, count is constant per row, and color joins in as a third
 * attribute at higher levels. */
export const SHAPES = ["circle", "square", "diamond"] as const;
export type ShapeKind = (typeof SHAPES)[number];

export const COUNTS = [1, 2, 3] as const;
export const COLOR_VARS = ["var(--color-pattern)", "var(--color-maths)", "var(--color-memory)"] as const;

export interface Cell {
  shape: ShapeKind;
  count: number;
  colorIndex: number;
}

export interface Puzzle {
  /** Row-major, length 9. The last cell is always the missing one (null). */
  grid: (Cell | null)[];
  choices: Cell[];
  correctIndex: number;
  useColor: boolean;
}

/** Color only becomes a third varying attribute from level 3 up — stacking more independent
 * rules is what makes higher levels genuinely harder to track, not just visually noisier. */
export function usesColor(level: number): boolean {
  return clampLevel(level) >= 3;
}

/** More answer choices (and therefore more near-miss distractors) at higher levels. */
export function choiceCountForLevel(level: number): number {
  const lvl = clampLevel(level);
  if (lvl <= 2) return 4;
  if (lvl <= 4) return 5;
  return 6;
}

function cellAt(
  row: number,
  col: number,
  shapesForColumns: ShapeKind[],
  countsForRows: number[],
  useColor: boolean
): Cell {
  return {
    shape: shapesForColumns[col],
    count: countsForRows[row],
    colorIndex: useColor ? (row + col) % COLOR_VARS.length : 0,
  };
}

function cellKey(c: Cell): string {
  return `${c.shape}-${c.count}-${c.colorIndex}`;
}

export function generatePuzzle(level: number, rng: () => number = Math.random): Puzzle {
  const useColor = usesColor(level);
  const shapesForColumns = shuffle([...SHAPES], rng);
  const countsForRows = shuffle([...COUNTS], rng);
  const lastIndex = GRID_SIZE - 1;

  const grid: (Cell | null)[] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const isMissing = row === lastIndex && col === lastIndex;
      grid.push(isMissing ? null : cellAt(row, col, shapesForColumns, countsForRows, useColor));
    }
  }

  const correct = cellAt(lastIndex, lastIndex, shapesForColumns, countsForRows, useColor);

  const candidates: Cell[] = [];
  shapesForColumns.forEach((s, i) => {
    if (i !== lastIndex) candidates.push({ shape: s, count: correct.count, colorIndex: correct.colorIndex });
  });
  countsForRows.forEach((c, i) => {
    if (i !== lastIndex) candidates.push({ shape: correct.shape, count: c, colorIndex: correct.colorIndex });
  });
  if (useColor) {
    for (let ci = 0; ci < COLOR_VARS.length; ci++) {
      if (ci !== correct.colorIndex) candidates.push({ shape: correct.shape, count: correct.count, colorIndex: ci });
    }
  }
  // A couple of "wrong on everything" options round out the higher-level choice counts.
  candidates.push({
    shape: shapesForColumns[(lastIndex + 1) % GRID_SIZE],
    count: countsForRows[(lastIndex + 1) % GRID_SIZE],
    colorIndex: useColor ? (correct.colorIndex + 1) % COLOR_VARS.length : 0,
  });
  candidates.push({
    shape: shapesForColumns[(lastIndex + 2) % GRID_SIZE],
    count: countsForRows[(lastIndex + 2) % GRID_SIZE],
    colorIndex: useColor ? (correct.colorIndex + 2) % COLOR_VARS.length : 0,
  });

  const seen = new Set([cellKey(correct)]);
  const distractors: Cell[] = [];
  const pool = shuffle(candidates, rng);
  for (const c of pool) {
    const key = cellKey(c);
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(c);
    if (distractors.length >= choiceCountForLevel(level) - 1) break;
  }

  const choices = shuffle([correct, ...distractors], rng);
  return { grid, choices, correctIndex: choices.indexOf(correct), useColor };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function clampLevel(level: number): number {
  return Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, level));
}
