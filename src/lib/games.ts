import type { GameId } from "@/lib/supabase/database.types";

export interface GameDef {
  id: GameId;
  name: string;
  category: string;
  tagline: string;
  colorVar: string;
  glyph: string;
  /** Route to the playable game, or null while it's still being built (see README status). */
  route: string | null;
}

/** Canonical game registry — single source of truth for names, colors, and routes. */
export const GAMES: GameDef[] = [
  {
    id: "quick_fire",
    name: "Mental Maths Training",
    category: "Mental Maths",
    tagline: "Fast arithmetic under the clock.",
    colorVar: "var(--color-maths)",
    glyph: "×",
    route: "/games/quick-fire",
  },
  {
    id: "recall_sprint",
    name: "Memory Training",
    category: "Memory",
    tagline: "Recall sequences before they fade.",
    colorVar: "var(--color-memory)",
    glyph: "❖",
    route: "/games/recall-sprint",
  },
  {
    id: "stroop_test",
    name: "Focus Training",
    category: "Focus",
    tagline: "Ignore the noise, name the color.",
    colorVar: "var(--color-focus)",
    glyph: "◎",
    route: "/games/stroop-test",
  },
  {
    id: "matrix_puzzle",
    name: "Pattern Training",
    category: "Pattern Recognition",
    tagline: "Spot the rule, complete the grid.",
    colorVar: "var(--color-pattern)",
    glyph: "▦",
    route: "/games/matrix-puzzle",
  },
  {
    id: "go_no_go",
    name: "Reaction Training",
    category: "Reaction",
    tagline: "Tap fast, skip the decoys.",
    colorVar: "var(--color-reaction)",
    glyph: "●",
    route: "/games/go-no-go",
  },
  {
    id: "typing_flow",
    name: "Typing Flow",
    category: "Typing",
    tagline: "Build speed and accuracy in rhythm.",
    colorVar: "var(--color-typing)",
    glyph: "Aa",
    route: "/games/typing-flow",
  },
];

export function getGame(id: GameId): GameDef {
  const game = GAMES.find((g) => g.id === id);
  if (!game) throw new Error(`Unknown game id: ${id}`);
  return game;
}
