import type { GameId } from "@/lib/supabase/database.types";

export interface GameDef {
  id: GameId;
  name: string;
  category: string;
  tagline: string;
  colorVar: string;
  glyph: string;
}

/** Canonical registry of the 5 games — single source of truth for names/colors/routes. */
export const GAMES: GameDef[] = [
  {
    id: "quick_fire",
    name: "Quick Fire",
    category: "Mental Maths",
    tagline: "Fast arithmetic under the clock.",
    colorVar: "var(--color-maths)",
    glyph: "×",
  },
  {
    id: "recall_sprint",
    name: "Recall Sprint",
    category: "Memory",
    tagline: "Recall sequences before they fade.",
    colorVar: "var(--color-memory)",
    glyph: "❖",
  },
  {
    id: "stroop_test",
    name: "Stroop Test",
    category: "Focus",
    tagline: "Ignore the noise, name the color.",
    colorVar: "var(--color-focus)",
    glyph: "◎",
  },
  {
    id: "matrix_puzzle",
    name: "Matrix Puzzle",
    category: "Pattern Recognition",
    tagline: "Spot the rule, complete the grid.",
    colorVar: "var(--color-pattern)",
    glyph: "▦",
  },
  {
    id: "go_no_go",
    name: "Go/No-Go",
    category: "Reaction",
    tagline: "Tap fast, skip the decoys.",
    colorVar: "var(--color-reaction)",
    glyph: "●",
  },
];

export function getGame(id: GameId): GameDef {
  const game = GAMES.find((g) => g.id === id);
  if (!game) throw new Error(`Unknown game id: ${id}`);
  return game;
}
