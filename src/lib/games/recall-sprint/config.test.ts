import { describe, expect, it } from "vitest";
import {
  avatarInitials,
  fullDeck,
  generateSequence,
  IMAGE_POOL,
  lengthToDifficultyLevel,
  memorizeMsForLength,
  MODES,
  MS_PER_ITEM,
  NAME_POOL,
  recallStyle,
  STARTING_LENGTH,
  startingLengthForTier,
} from "./config";

describe("startingLengthForTier", () => {
  it("starts the ladder at 6 for the easiest tier", () => {
    expect(startingLengthForTier(0)).toBe(STARTING_LENGTH);
    expect(startingLengthForTier(0)).toBe(6);
  });

  it("grows for harder tiers", () => {
    const lengths = [0, 1, 2, 3, 4].map((i) => startingLengthForTier(i));
    for (let i = 1; i < lengths.length; i++) {
      expect(lengths[i]).toBeGreaterThan(lengths[i - 1]);
    }
  });

  it("clamps out-of-range tier indices", () => {
    expect(startingLengthForTier(-1)).toBe(startingLengthForTier(0));
    expect(startingLengthForTier(99)).toBe(startingLengthForTier(4));
  });

  it("starts compound-symbol modes (cards, images, names) a few rungs below numbers", () => {
    for (const mode of ["cards", "images", "names"] as const) {
      expect(startingLengthForTier(0, mode)).toBeLessThan(startingLengthForTier(0, "numbers"));
    }
  });

  it("never goes below a minimum starting length regardless of mode offset", () => {
    expect(startingLengthForTier(0, "cards")).toBeGreaterThanOrEqual(3);
  });
});

describe("memorizeMsForLength", () => {
  it("scales with length rather than staying flat", () => {
    const short = memorizeMsForLength(6);
    const long = memorizeMsForLength(20);
    expect(long).toBeGreaterThan(short);
    expect(short).toBe(6 * MS_PER_ITEM + 1000);
  });

  it("defaults to the standard 1x pace", () => {
    expect(memorizeMsForLength(6)).toBe(memorizeMsForLength(6, 1));
  });

  it("scales up for a relaxed pace and down for a brisk one", () => {
    const relaxed = memorizeMsForLength(10, 1.3);
    const standard = memorizeMsForLength(10, 1);
    const brisk = memorizeMsForLength(10, 0.75);
    expect(relaxed).toBeGreaterThan(standard);
    expect(brisk).toBeLessThan(standard);
  });
});

describe("lengthToDifficultyLevel", () => {
  it("starts at level 1 for the starting length", () => {
    expect(lengthToDifficultyLevel(STARTING_LENGTH)).toBe(1);
  });

  it("increases every 4 rungs cleared past the start, capped at 5", () => {
    expect(lengthToDifficultyLevel(6)).toBe(1);
    expect(lengthToDifficultyLevel(9)).toBe(1);
    expect(lengthToDifficultyLevel(10)).toBe(2);
    expect(lengthToDifficultyLevel(14)).toBe(3);
    expect(lengthToDifficultyLevel(18)).toBe(4);
    expect(lengthToDifficultyLevel(22)).toBe(5);
    expect(lengthToDifficultyLevel(100)).toBe(5);
  });

  it("never goes below 1 even for a length below the starting point", () => {
    expect(lengthToDifficultyLevel(0)).toBe(1);
  });
});

describe("recallStyle", () => {
  it("is a pairing task for names and order-recall for everything else", () => {
    expect(recallStyle("names")).toBe("pairing");
    expect(recallStyle("numbers")).toBe("order");
    expect(recallStyle("cards")).toBe("order");
    expect(recallStyle("images")).toBe("order");
  });
});

describe("generateSequence", () => {
  it("returns one digit (0-9) per item for numbers mode, however long the ladder gets", () => {
    const seq = generateSequence("numbers", 30, Math.random);
    expect(seq).toHaveLength(30);
    seq.forEach((n) => expect(/^\d$/.test(n)).toBe(true));
  });

  it("returns unique cards from a real 52-card deck while the ladder fits", () => {
    const seq = generateSequence("cards", 40, Math.random);
    expect(seq).toHaveLength(40);
    expect(new Set(seq).size).toBe(40);
    seq.forEach((card) => expect(fullDeck()).toContain(card));
  });

  it("falls back to repeating shuffled passes once the ladder outgrows the deck", () => {
    const seq = generateSequence("cards", 80, Math.random);
    expect(seq).toHaveLength(80);
    seq.forEach((card) => expect(fullDeck()).toContain(card));
    // Never two identical cards back-to-back even across the repeated-pass boundary.
    for (let i = 1; i < seq.length; i++) {
      expect(seq[i]).not.toBe(seq[i - 1]);
    }
  });

  it("returns unique images from the image pool while the ladder fits", () => {
    const seq = generateSequence("images", 20, Math.random);
    expect(seq).toHaveLength(20);
    expect(new Set(seq).size).toBe(20);
    seq.forEach((img) => expect(IMAGE_POOL).toContain(img));
  });

  it("returns unique names from the name pool while the ladder fits", () => {
    const seq = generateSequence("names", 20, Math.random);
    expect(seq).toHaveLength(20);
    expect(new Set(seq).size).toBe(20);
    seq.forEach((name) => expect(NAME_POOL).toContain(name));
  });
});

describe("avatarInitials", () => {
  it("uses a 2-letter prefix when there's no collision", () => {
    expect(avatarInitials(["Emma", "Liam", "Zoe"])).toEqual(["EM", "LI", "ZO"]);
  });

  it("lengthens the prefix when 2 letters would collide (Noah/Nora)", () => {
    const initials = avatarInitials(["Noah", "Nora", "Leo"]);
    expect(new Set(initials).size).toBe(3);
    expect(initials[0]).not.toBe(initials[1]);
  });

  it("never produces a collision across the real name pool in random draws", () => {
    for (let trial = 0; trial < 50; trial++) {
      const shuffled = [...NAME_POOL].sort(() => Math.random() - 0.5).slice(0, 12);
      const initials = avatarInitials(shuffled);
      expect(new Set(initials).size).toBe(shuffled.length);
    }
  });
});

describe("fullDeck", () => {
  it("has exactly 52 unique cards", () => {
    const deck = fullDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck).size).toBe(52);
  });
});

describe("MODES", () => {
  it("lists all 4 modes", () => {
    expect(MODES.map((m) => m.id).sort()).toEqual(["cards", "images", "names", "numbers"]);
  });
});
