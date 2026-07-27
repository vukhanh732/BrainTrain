import { describe, expect, it } from "vitest";
import {
  bestTimeOfDay,
  generateSuggestions,
  overallInsight,
  perGameInsight,
  replayEloHistory,
  timeOfDayBreakdown,
  type PerGameInsight,
  type SessionRow,
} from "./insights";
import { eloDeltaForSession } from "./elo";
import { GAMES } from "./games";
import type { GameId } from "@/lib/supabase/database.types";

function session(overrides: Partial<SessionRow> & { played_at: string }): SessionRow {
  return {
    game_id: "quick_fire",
    score: 10,
    accuracy: 0.8,
    duration_ms: 30_000,
    difficulty_level: 2,
    ...overrides,
  };
}

describe("replayEloHistory", () => {
  it("returns an empty array for no sessions", () => {
    expect(replayEloHistory([])).toEqual([]);
  });

  it("matches manual eloDeltaForSession replay for a chronological sequence", () => {
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-01T00:00:00Z", accuracy: 0.9, difficulty_level: 2 }),
      session({ played_at: "2026-01-02T00:00:00Z", accuracy: 0.5, difficulty_level: 3 }),
      session({ played_at: "2026-01-03T00:00:00Z", accuracy: 0.95, difficulty_level: 4 }),
    ];

    let expectedElo = 0;
    const expected: number[] = [];
    for (const s of sessions) {
      const delta = eloDeltaForSession(s.accuracy ?? 0, s.difficulty_level, expectedElo);
      expectedElo = Math.max(0, expectedElo + delta);
      expected.push(expectedElo);
    }

    const history = replayEloHistory(sessions);
    expect(history.map((p) => p.elo)).toEqual(expected);
  });

  it("sorts out-of-order input by played_at before replaying", () => {
    const inOrder = replayEloHistory([
      session({ played_at: "2026-01-01T00:00:00Z", accuracy: 0.9 }),
      session({ played_at: "2026-01-02T00:00:00Z", accuracy: 0.9 }),
    ]);
    const reversed = replayEloHistory([
      session({ played_at: "2026-01-02T00:00:00Z", accuracy: 0.9 }),
      session({ played_at: "2026-01-01T00:00:00Z", accuracy: 0.9 }),
    ]);
    expect(reversed.map((p) => p.elo)).toEqual(inOrder.map((p) => p.elo));
  });

  it("never lets elo go negative even after a big loss from a low base", () => {
    const history = replayEloHistory([session({ played_at: "2026-01-01T00:00:00Z", accuracy: 0 })]);
    expect(history[0].elo).toBeGreaterThanOrEqual(0);
  });
});

describe("perGameInsight", () => {
  it("returns a null-filled shape for a game with zero sessions", () => {
    const result = perGameInsight([], "quick_fire");
    expect(result.totalSessions).toBe(0);
    expect(result.bestScore).toBeNull();
    expect(result.recentTrendPct).toBeNull();
    expect(result.accuracyHistory).toEqual([]);
  });

  it("only includes sessions for the requested game", () => {
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-01T00:00:00Z", game_id: "quick_fire" }),
      session({ played_at: "2026-01-01T00:00:00Z", game_id: "stroop_test" }),
    ];
    expect(perGameInsight(sessions, "quick_fire").totalSessions).toBe(1);
  });

  it("computes best score/accuracy across all sessions", () => {
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-01T00:00:00Z", score: 10, accuracy: 0.5 }),
      session({ played_at: "2026-01-02T00:00:00Z", score: 25, accuracy: 0.9 }),
      session({ played_at: "2026-01-03T00:00:00Z", score: 15, accuracy: 0.7 }),
    ];
    const result = perGameInsight(sessions, "quick_fire");
    expect(result.bestScore).toBe(25);
    expect(result.bestAccuracy).toBe(0.9);
    expect(result.currentDifficultyLevel).toBe(2);
    expect(result.lastPlayedAt).toBe("2026-01-03T00:00:00Z");
  });

  it("computes a positive recentTrendPct when recent accuracy beats prior accuracy", () => {
    const dates = Array.from({ length: 10 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`);
    const sessions: SessionRow[] = dates.map((played_at, i) =>
      session({ played_at, accuracy: i < 5 ? 0.5 : 0.9 })
    );
    const result = perGameInsight(sessions, "quick_fire");
    expect(result.recentTrendPct).toBe(40);
  });

  it("leaves recentTrendPct null with fewer than two full windows of history", () => {
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-01T00:00:00Z" }),
      session({ played_at: "2026-01-02T00:00:00Z" }),
    ];
    expect(perGameInsight(sessions, "quick_fire").recentTrendPct).toBeNull();
  });

  it("counts sessions within the last 7 and 30 days relative to `now`", () => {
    const now = new Date("2026-01-31T00:00:00Z");
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-30T00:00:00Z" }), // 1 day ago
      session({ played_at: "2026-01-10T00:00:00Z" }), // 21 days ago
      session({ played_at: "2025-11-01T00:00:00Z" }), // long ago
    ];
    const result = perGameInsight(sessions, "quick_fire", now);
    expect(result.sessionsLast7Days).toBe(1);
    expect(result.sessionsLast30Days).toBe(2);
  });

  it("caps accuracyHistory at the most recent 20 sessions", () => {
    const sessions: SessionRow[] = Array.from({ length: 25 }, (_, i) =>
      session({ played_at: `2026-01-${String((i % 28) + 1).padStart(2, "0")}T00:00:00Z` })
    );
    expect(perGameInsight(sessions, "quick_fire").accuracyHistory.length).toBe(20);
  });
});

describe("timeOfDayBreakdown / bestTimeOfDay", () => {
  it("buckets sessions by UTC hour", () => {
    const sessions: SessionRow[] = [
      session({ played_at: "2026-01-01T08:00:00Z" }), // morning
      session({ played_at: "2026-01-01T20:00:00Z" }), // evening
    ];
    const buckets = timeOfDayBreakdown(sessions);
    expect(buckets.find((b) => b.id === "morning")!.sessions).toBe(1);
    expect(buckets.find((b) => b.id === "evening")!.sessions).toBe(1);
  });

  it("ignores buckets below the minimum sample size", () => {
    const sessions: SessionRow[] = [session({ played_at: "2026-01-01T08:00:00Z", accuracy: 1 })];
    expect(bestTimeOfDay(timeOfDayBreakdown(sessions))).toBeNull();
  });

  it("picks the bucket with the highest average accuracy once it has enough samples", () => {
    const morning = Array.from({ length: 3 }, (_, i) =>
      session({ played_at: `2026-01-0${i + 1}T08:00:00Z`, accuracy: 0.95 })
    );
    const evening = Array.from({ length: 3 }, (_, i) =>
      session({ played_at: `2026-01-0${i + 1}T20:00:00Z`, accuracy: 0.5 })
    );
    const best = bestTimeOfDay(timeOfDayBreakdown([...morning, ...evening]));
    expect(best?.id).toBe("morning");
  });
});

describe("overallInsight", () => {
  function buildPerGame(overrides: Partial<Record<GameId, Partial<PerGameInsight>>> = {}) {
    const base: Record<GameId, PerGameInsight> = Object.fromEntries(
      GAMES.map((g) => [g.id, perGameInsight([], g.id)])
    ) as Record<GameId, PerGameInsight>;
    for (const [id, partial] of Object.entries(overrides)) {
      base[id as GameId] = { ...base[id as GameId], ...partial };
    }
    return base;
  }

  it("reports zero/null state with no sessions played", () => {
    const result = overallInsight([], buildPerGame());
    expect(result.totalSessions).toBe(0);
    expect(result.overallAvgAccuracy).toBeNull();
    expect(result.mostPlayedGame).toBeNull();
    expect(result.mostImprovedGame).toBeNull();
  });

  it("identifies the most played game", () => {
    const perGame = buildPerGame({
      quick_fire: { totalSessions: 5 },
      stroop_test: { totalSessions: 2 },
    });
    expect(overallInsight([], perGame).mostPlayedGame).toBe("quick_fire");
  });

  it("only names a most-improved game when its trend is actually positive", () => {
    const improving = buildPerGame({
      quick_fire: { totalSessions: 5, recentTrendPct: 15 },
      stroop_test: { totalSessions: 5, recentTrendPct: -5 },
    });
    expect(overallInsight([], improving).mostImprovedGame).toBe("quick_fire");

    const allDeclining = buildPerGame({
      quick_fire: { totalSessions: 5, recentTrendPct: -15 },
      stroop_test: { totalSessions: 5, recentTrendPct: -5 },
    });
    expect(overallInsight([], allDeclining).mostImprovedGame).toBeNull();
  });
});

describe("generateSuggestions", () => {
  function buildPerGame(overrides: Partial<Record<GameId, Partial<PerGameInsight>>>) {
    const base: Record<GameId, PerGameInsight> = Object.fromEntries(
      GAMES.map((g) => [g.id, perGameInsight([], g.id)])
    ) as Record<GameId, PerGameInsight>;
    for (const [id, partial] of Object.entries(overrides)) {
      base[id as GameId] = { ...base[id as GameId], ...partial };
    }
    return base;
  }

  it("suggests trying never-played games once at least one game has been played", () => {
    const perGame = buildPerGame({ quick_fire: { totalSessions: 3 } });
    const suggestions = generateSuggestions(perGame);
    expect(suggestions.some((s) => s.gameId === "stroop_test" && s.title.includes("Try"))).toBe(true);
  });

  it("does not suggest anything when nothing has ever been played", () => {
    const suggestions = generateSuggestions(buildPerGame({}));
    expect(suggestions).toEqual([]);
  });

  it("flags a declining trend", () => {
    const perGame = buildPerGame({
      quick_fire: { totalSessions: 5, recentTrendPct: -20, lastPlayedAt: new Date().toISOString() },
    });
    const suggestions = generateSuggestions(perGame);
    expect(suggestions.some((s) => s.title.includes("slipping"))).toBe(true);
  });

  it("flags a stale game not played in over a week", () => {
    const now = new Date("2026-01-31T00:00:00Z");
    const perGame = buildPerGame({
      quick_fire: { totalSessions: 5, lastPlayedAt: "2026-01-01T00:00:00Z" },
    });
    const suggestions = generateSuggestions(perGame, now);
    expect(suggestions.some((s) => s.title.includes("Revisit"))).toBe(true);
  });

  it("identifies the weakest category by categoryScore", () => {
    const perGame = buildPerGame({
      quick_fire: { totalSessions: 5, avgAccuracy: 0.95, currentDifficultyLevel: 5, lastPlayedAt: new Date().toISOString() },
      stroop_test: { totalSessions: 5, avgAccuracy: 0.4, currentDifficultyLevel: 1, lastPlayedAt: new Date().toISOString() },
    });
    const suggestions = generateSuggestions(perGame);
    expect(suggestions.some((s) => s.gameId === "stroop_test" && s.title.includes("weakest"))).toBe(true);
  });

  it("sorts by priority descending", () => {
    const perGame = buildPerGame({
      quick_fire: { totalSessions: 5, avgAccuracy: 0.9, currentDifficultyLevel: 3, lastPlayedAt: new Date().toISOString() },
    });
    const suggestions = generateSuggestions(perGame);
    for (let i = 1; i < suggestions.length; i++) {
      expect(suggestions[i - 1].priority).toBeGreaterThanOrEqual(suggestions[i].priority);
    }
  });
});
