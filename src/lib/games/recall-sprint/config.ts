/**
 * Recall Sprint is a classic escalating digit-span ladder, not a single one-shot memorize/recall
 * pass: you clear a sequence, the next one is one item longer, and it keeps going until you get
 * one wrong (or time out) — the previous design generated exactly one sequence per round and
 * then ended, which is what read as "ends after 1 sequence."
 */
export const STARTING_LENGTH = 6;
export const LENGTH_STEP = 1;
export const MS_PER_ITEM = 1400;
export const BASE_MEMORIZE_MS = 1000;

export type Mode = "numbers" | "cards" | "images" | "names";

export const MODES: { id: Mode; label: string }[] = [
  { id: "numbers", label: "Numbers" },
  { id: "cards", label: "Cards" },
  { id: "images", label: "Images" },
  { id: "names", label: "Names & Faces" },
];

/** Same "start at a chosen difficulty" customization Quick Fire has — each tier is a different
 * starting rung on the ladder rather than a different generator, since the ladder itself is
 * already the escalating-difficulty mechanic. */
export const TIER_LABELS = ["Warm Up", "Easy", "Medium", "Hard", "Expert"] as const;
const TIER_STARTING_LENGTHS = [6, 9, 12, 15, 18];

/** Numbers are a single familiar digit per item, but a card is a compound rank+suit symbol out of
 * 52 possibilities, and images/names carry similar compound identity — all three take real
 * encoding effort per item, so they start a few rungs lower than numbers at the same tier. */
const MODE_LENGTH_OFFSET: Record<Mode, number> = {
  numbers: 0,
  cards: -2,
  images: -2,
  names: -2,
};

export function startingLengthForTier(tierIndex: number, mode: Mode = "numbers"): number {
  const base = TIER_STARTING_LENGTHS[Math.max(0, Math.min(TIER_STARTING_LENGTHS.length - 1, tierIndex))];
  return Math.max(3, base + MODE_LENGTH_OFFSET[mode]);
}

/** Numbers, Cards, and Images are order-recall: reproduce the exact sequence. Names & Faces is
 * a pairing task instead (Memory League's own Names & Faces game works the same way) — you're
 * shown the faces again, shuffled, and have to supply the matching name for each, not the
 * original presentation order. */
export function recallStyle(mode: Mode): "order" | "pairing" {
  return mode === "names" ? "pairing" : "order";
}

export const CARD_RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export const CARD_SUITS = ["♠", "♥", "♦", "♣"] as const;
export const RED_SUITS = new Set<string>(["♥", "♦"]);

export const IMAGE_POOL = [
  "🍎", "🚗", "🐶", "🌙", "⚽", "🎸", "🍕", "🌵", "🦋", "🎈",
  "🐝", "🍔", "🚀", "🎧", "🧩", "🌈", "🍩", "🐬", "🎯", "🕹️",
  "🍉", "🐢", "🎺", "🌻", "🍿", "🦖", "🎨", "🧸", "🚲", "⛄",
];

export const NAME_POOL = [
  "Emma", "Liam", "Olivia", "Noah", "Ava", "Ethan", "Sophia", "Mason", "Isabella", "Lucas",
  "Mia", "James", "Amelia", "Benjamin", "Harper", "Elijah", "Evelyn", "Alexander", "Charlotte",
  "Daniel", "Grace", "Henry", "Chloe", "Sebastian", "Zoe", "Jack", "Layla", "Owen", "Nora", "Leo",
];

/** Recall Sprint has no fixed round duration to customize (it's a ladder that runs until you
 * fail) — its customization knob is pace instead: how much memorize time each item gets.
 * Standard (1x) is the default; Relaxed/Brisk scale it up/down. */
export const PACE_LABELS = ["Relaxed", "Standard", "Brisk"] as const;
export const PACE_MULTIPLIERS = [1.3, 1, 0.75] as const;
export const DEFAULT_PACE_MULTIPLIER = 1;

export function memorizeMsForLength(length: number, paceMultiplier: number = DEFAULT_PACE_MULTIPLIER): number {
  return Math.round((length * MS_PER_ITEM + BASE_MEMORIZE_MS) * paceMultiplier);
}

/** Maps the ladder's raw length (unbounded, grows every round) into the shared 1-5 difficulty
 * scale that categoryScore()/Brain Score expects — every 4 rungs cleared past the 6-item start
 * earns another difficulty point, capping at 5 like every other game. */
export function lengthToDifficultyLevel(length: number): number {
  return Math.max(1, Math.min(5, Math.floor((length - STARTING_LENGTH) / 4) + 1));
}

/** Every mode's sequence is a list of unique display strings — a digit string, a "10♥"-style
 * card, an emoji, or a name — which keeps order-recall grading identical across modes. Cards and
 * Images fall back to a repeated (non-unique) draw once the ladder outgrows the pool (52 cards /
 * 30 images) rather than erroring or stalling. */
export function generateSequence(mode: Mode, length: number, rng: () => number = Math.random): string[] {
  switch (mode) {
    case "numbers":
      return Array.from({ length }, () => String(Math.floor(rng() * 10)));
    case "cards":
      return sampleWithFallback(fullDeck(), length, rng);
    case "images":
      return sampleWithFallback(IMAGE_POOL, length, rng);
    case "names":
      return sampleWithFallback(NAME_POOL, length, rng);
  }
}

export function fullDeck(): string[] {
  return CARD_RANKS.flatMap((rank) => CARD_SUITS.map((suit) => `${rank}${suit}`));
}

/** The Names & Faces avatar only shows a short prefix of each name, but a fixed 2-letter prefix
 * collides for real pairs in the pool ("Noah"/"Nora", "James"/"Jack", "Charlotte"/"Chloe") —
 * when both land in the same round, two faces would render as identical, undistinguishable
 * avatars. This finds the shortest prefix length that's unique across the given round's names
 * (falling back to an index suffix in the practically-impossible case that never resolves). */
export function avatarInitials(names: string[]): string[] {
  for (let len = 2; len <= 6; len++) {
    const candidates = names.map((n) => n.slice(0, len).toUpperCase());
    if (new Set(candidates).size === candidates.length) return candidates;
  }
  return names.map((n, i) => `${n.slice(0, 2).toUpperCase()}${i}`);
}

function sampleWithFallback(pool: string[], count: number, rng: () => number): string[] {
  if (count <= pool.length) return shuffle([...pool], rng).slice(0, count);
  // Ladder has outgrown the pool: shuffle the full pool in, then keep drawing shuffled passes
  // (never immediately repeating the previous item) to fill the remaining length.
  const result = shuffle([...pool], rng);
  while (result.length < count) {
    const nextPass = shuffle([...pool], rng);
    if (nextPass[0] === result[result.length - 1]) {
      [nextPass[0], nextPass[1]] = [nextPass[1], nextPass[0]];
    }
    result.push(...nextPass);
  }
  return result.slice(0, count);
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
