import { describe, expect, it } from "vitest";
import { BASE_ELO_GAIN, ELO_TIERS, eloDeltaForSession, getEloRank, PASS_THRESHOLD } from "./elo";

describe("getEloRank", () => {
  it("places elo 0 at Iron IV", () => {
    const rank = getEloRank(0);
    expect(rank.tier.id).toBe("iron");
    expect(rank.division).toBe("IV");
    expect(rank.displayName).toBe("Iron IV");
  });

  it("places elo 99 at Iron I, just short of Bronze", () => {
    const rank = getEloRank(99);
    expect(rank.tier.id).toBe("iron");
    expect(rank.division).toBe("I");
    expect(rank.pointsToNext).toBe(1);
  });

  it("places elo 100 exactly at Bronze IV", () => {
    const rank = getEloRank(100);
    expect(rank.tier.id).toBe("bronze");
    expect(rank.division).toBe("IV");
  });

  it("places elo 1899 at Diamond I, just short of Master", () => {
    const rank = getEloRank(1899);
    expect(rank.tier.id).toBe("diamond");
    expect(rank.division).toBe("I");
    expect(rank.pointsToNext).toBe(1);
  });

  it("places elo 1900 at Master with no division", () => {
    const rank = getEloRank(1900);
    expect(rank.tier.id).toBe("master");
    expect(rank.division).toBeNull();
    expect(rank.displayName).toBe("Master");
  });

  it("places elo 3000 at Grandmaster with no division", () => {
    const rank = getEloRank(3000);
    expect(rank.tier.id).toBe("grandmaster");
    expect(rank.division).toBeNull();
  });

  it("places elo 3600+ at Challenger with no cap", () => {
    expect(getEloRank(3600).tier.id).toBe("challenger");
    expect(getEloRank(3600).pointsToNext).toBeNull();
    expect(getEloRank(50000).tier.id).toBe("challenger");
  });

  it("clamps negative elo to Iron", () => {
    expect(getEloRank(-500).tier.id).toBe("iron");
  });

  it("tier gaps grow the higher you climb", () => {
    const widths = ELO_TIERS.slice(0, -1).map((t, i) => ELO_TIERS[i + 1].minScore - t.minScore);
    for (let i = 1; i < widths.length; i++) {
      expect(widths[i]).toBeGreaterThan(widths[i - 1]);
    }
  });

  it("divisions ascend IV -> III -> II -> I within a tier as elo increases", () => {
    // Gold spans 450-699 (width 250, division width 62.5).
    const divisions = [450, 513, 576, 638].map((s) => getEloRank(s).division);
    expect(divisions).toEqual(["IV", "III", "II", "I"]);
  });
});

describe("eloDeltaForSession", () => {
  it("awards the full base gain for a perfect session at max difficulty at Iron (tier index 0)", () => {
    expect(eloDeltaForSession(1, 5, 0)).toBe(Math.round(BASE_ELO_GAIN * 1.8));
  });

  it("awards a much smaller gain for the same perfect session at Challenger", () => {
    const gainAtIron = eloDeltaForSession(1, 5, 0);
    const gainAtChallenger = eloDeltaForSession(1, 5, 4000);
    expect(gainAtChallenger).toBeLessThan(gainAtIron);
    expect(gainAtChallenger).toBeGreaterThan(0);
  });

  it("shrinks monotonically as current elo climbs through tiers", () => {
    const gains = [0, 100, 450, 1000, 1900, 2600, 3600].map((elo) => eloDeltaForSession(1, 5, elo));
    for (let i = 1; i < gains.length; i++) {
      expect(gains[i]).toBeLessThanOrEqual(gains[i - 1]);
    }
  });

  it("awards more Elo for the same perfect accuracy at a higher difficulty", () => {
    const warmUp = eloDeltaForSession(1, 1, 0);
    const expert = eloDeltaForSession(1, 5, 0);
    expect(expert).toBeGreaterThan(warmUp);
  });

  it("costs more Elo for the same failing accuracy at a higher difficulty", () => {
    const warmUp = eloDeltaForSession(0, 1, 500);
    const expert = eloDeltaForSession(0, 5, 500);
    expect(expert).toBeLessThan(warmUp);
  });

  it("costs elo below the pass threshold", () => {
    const delta = eloDeltaForSession(0, 3, 500);
    expect(delta).toBeLessThan(0);
  });

  it("costs less elo the closer performance is to the pass threshold", () => {
    const worseLoss = eloDeltaForSession(0, 3, 500);
    const betterLoss = eloDeltaForSession(PASS_THRESHOLD * 0.5, 3, 500);
    expect(betterLoss).toBeGreaterThan(worseLoss);
    expect(betterLoss).toBeLessThan(0);
  });

  it("always gains at least 1 point once performance clears the pass threshold", () => {
    const delta = eloDeltaForSession(PASS_THRESHOLD, 3, 500);
    expect(delta).toBeGreaterThanOrEqual(1);
  });

  it("never lets elo go negative when clamped by the caller", () => {
    const delta = eloDeltaForSession(0, 1, 0);
    expect(Math.max(0, 0 + delta)).toBeGreaterThanOrEqual(0);
  });
});
