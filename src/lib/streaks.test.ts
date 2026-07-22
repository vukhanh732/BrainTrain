import { describe, expect, it } from "vitest";
import { addDaysUTC, computeStreakUpdate, daysBetween, type StreakState } from "./streaks";

function state(overrides: Partial<StreakState> = {}): StreakState {
  return {
    current_streak: 5,
    longest_streak: 10,
    last_active_date: "2026-07-20",
    streak_freezes_available: 1,
    streak_freeze_used_on: null,
    freezes_reset_on: "2026-08-01",
    ...overrides,
  };
}

describe("daysBetween / addDaysUTC", () => {
  it("counts whole days", () => {
    expect(daysBetween("2026-07-20", "2026-07-21")).toBe(1);
    expect(daysBetween("2026-07-20", "2026-07-22")).toBe(2);
    expect(daysBetween("2026-07-20", "2026-07-20")).toBe(0);
  });

  it("adds days across month boundaries", () => {
    expect(addDaysUTC("2026-07-30", 7)).toBe("2026-08-06");
  });
});

describe("computeStreakUpdate", () => {
  it("returns null if already recorded today", () => {
    expect(computeStreakUpdate(state({ last_active_date: "2026-07-22" }), "2026-07-22")).toBeNull();
  });

  it("is the first-ever play when last_active_date is null", () => {
    const result = computeStreakUpdate(state({ last_active_date: null, current_streak: 0 }), "2026-07-22");
    expect(result?.current_streak).toBe(1);
    expect(result?.last_active_date).toBe("2026-07-22");
  });

  it("increments the streak on a consecutive day", () => {
    const result = computeStreakUpdate(state({ last_active_date: "2026-07-21" }), "2026-07-22");
    expect(result?.current_streak).toBe(6);
    expect(result?.longest_streak).toBe(10);
  });

  it("updates longest_streak once current_streak exceeds it", () => {
    const result = computeStreakUpdate(
      state({ last_active_date: "2026-07-21", current_streak: 10, longest_streak: 10 }),
      "2026-07-22"
    );
    expect(result?.current_streak).toBe(11);
    expect(result?.longest_streak).toBe(11);
  });

  it("auto-consumes a freeze when exactly one day was missed and one is available", () => {
    const result = computeStreakUpdate(
      state({ last_active_date: "2026-07-20", streak_freezes_available: 1 }),
      "2026-07-22"
    );
    expect(result?.current_streak).toBe(6);
    expect(result?.streak_freezes_available).toBe(0);
    expect(result?.streak_freeze_used_on).toBe("2026-07-22");
  });

  it("resets the streak when one day was missed and no freeze is available", () => {
    const result = computeStreakUpdate(
      state({ last_active_date: "2026-07-20", streak_freezes_available: 0 }),
      "2026-07-22"
    );
    expect(result?.current_streak).toBe(1);
  });

  it("resets the streak when more than one day was missed, even with a freeze available", () => {
    const result = computeStreakUpdate(
      state({ last_active_date: "2026-07-18", streak_freezes_available: 1 }),
      "2026-07-22"
    );
    expect(result?.current_streak).toBe(1);
    expect(result?.streak_freezes_available).toBe(1); // freeze not consumed — gap was too large
  });

  it("refills freezes to 1 once freezes_reset_on has passed", () => {
    const result = computeStreakUpdate(
      state({
        last_active_date: "2026-07-21",
        streak_freezes_available: 0,
        freezes_reset_on: "2026-07-22",
      }),
      "2026-07-22"
    );
    expect(result?.streak_freezes_available).toBe(1);
    expect(result?.freezes_reset_on).toBe("2026-07-29");
  });

  it("does not refill freezes before freezes_reset_on", () => {
    const result = computeStreakUpdate(
      state({
        last_active_date: "2026-07-21",
        streak_freezes_available: 0,
        freezes_reset_on: "2026-07-25",
      }),
      "2026-07-22"
    );
    expect(result?.streak_freezes_available).toBe(0);
    expect(result?.freezes_reset_on).toBe("2026-07-25");
  });
});
