import { GAMES, getGame } from "@/lib/games";
import { categoryScore } from "@/lib/scoring";
import { eloDeltaForSession } from "@/lib/elo";
import type { GameId } from "@/lib/supabase/database.types";

/** The subset of a game_sessions row that every insights function needs. Accepting exactly this
 * (not the full Supabase row type) keeps every function below testable with plain object literals. */
export interface SessionRow {
  game_id: GameId;
  score: number;
  accuracy: number | null;
  duration_ms: number;
  difficulty_level: number;
  played_at: string;
}

export interface EloHistoryPoint {
  playedAt: string;
  gameId: GameId;
  elo: number;
  delta: number;
}

/**
 * Brain Elo has no history column — it's a single running total that only ever moves by
 * `eloDeltaForSession`'s delta (see src/lib/elo.ts). But that function is pure and deterministic,
 * so the whole trajectory can be reconstructed by replaying every session in play order from
 * elo=0. This is what powers the Elo-over-time chart without any new DB column/migration.
 */
export function replayEloHistory(sessions: SessionRow[]): EloHistoryPoint[] {
  const chronological = [...sessions].sort((a, b) => a.played_at.localeCompare(b.played_at));
  let elo = 0;
  const points: EloHistoryPoint[] = [];
  for (const session of chronological) {
    const delta = eloDeltaForSession(session.accuracy ?? 0, session.difficulty_level, elo);
    elo = Math.max(0, elo + delta);
    points.push({ playedAt: session.played_at, gameId: session.game_id, elo, delta });
  }
  return points;
}

export interface AccuracyPoint {
  playedAt: string;
  accuracy: number;
  score: number;
  difficultyLevel: number;
}

export interface PerGameInsight {
  gameId: GameId;
  totalSessions: number;
  bestScore: number | null;
  bestAccuracy: number | null;
  avgAccuracy: number | null;
  avgDurationMs: number | null;
  totalTimeMs: number;
  currentDifficultyLevel: number | null;
  lastPlayedAt: string | null;
  sessionsLast7Days: number;
  sessionsLast30Days: number;
  /** Average accuracy of the most recent up-to-5 sessions minus the up-to-5 before that, in
   * percentage points. Positive = improving, negative = declining. Null with too little history. */
  recentTrendPct: number | null;
  /** Chronological, capped at the most recent 20 for a sparkline — full history isn't needed to
   * see a shape, and an unbounded array would grow a per-game card's payload indefinitely. */
  accuracyHistory: AccuracyPoint[];
}

const TREND_WINDOW = 5;
const HISTORY_CAP = 20;

export function perGameInsight(sessions: SessionRow[], gameId: GameId, now: Date = new Date()): PerGameInsight {
  const gameSessions = sessions.filter((s) => s.game_id === gameId);
  const chronological = [...gameSessions].sort((a, b) => a.played_at.localeCompare(b.played_at));

  if (chronological.length === 0) {
    return {
      gameId,
      totalSessions: 0,
      bestScore: null,
      bestAccuracy: null,
      avgAccuracy: null,
      avgDurationMs: null,
      totalTimeMs: 0,
      currentDifficultyLevel: null,
      lastPlayedAt: null,
      sessionsLast7Days: 0,
      sessionsLast30Days: 0,
      recentTrendPct: null,
      accuracyHistory: [],
    };
  }

  const accuracies = chronological.map((s) => s.accuracy ?? 0);
  const nowMs = now.getTime();
  const sessionsLast7Days = chronological.filter((s) => nowMs - new Date(s.played_at).getTime() <= 7 * MS_PER_DAY).length;
  const sessionsLast30Days = chronological.filter((s) => nowMs - new Date(s.played_at).getTime() <= 30 * MS_PER_DAY).length;

  const recentWindow = accuracies.slice(-TREND_WINDOW);
  const priorWindow = accuracies.slice(-TREND_WINDOW * 2, -TREND_WINDOW);
  const recentTrendPct =
    priorWindow.length > 0
      ? Math.round((average(recentWindow) - average(priorWindow)) * 100)
      : null;

  const last = chronological[chronological.length - 1];

  return {
    gameId,
    totalSessions: chronological.length,
    bestScore: Math.max(...chronological.map((s) => s.score)),
    bestAccuracy: Math.max(...accuracies),
    avgAccuracy: average(accuracies),
    avgDurationMs: average(chronological.map((s) => s.duration_ms)),
    totalTimeMs: chronological.reduce((sum, s) => sum + s.duration_ms, 0),
    currentDifficultyLevel: last.difficulty_level,
    lastPlayedAt: last.played_at,
    sessionsLast7Days,
    sessionsLast30Days,
    recentTrendPct,
    accuracyHistory: chronological.slice(-HISTORY_CAP).map((s) => ({
      playedAt: s.played_at,
      accuracy: s.accuracy ?? 0,
      score: s.score,
      difficultyLevel: s.difficulty_level,
    })),
  };
}

const TIME_BUCKETS = [
  { id: "night", label: "Night", startHour: 0, endHour: 5 },
  { id: "morning", label: "Morning", startHour: 5, endHour: 12 },
  { id: "afternoon", label: "Afternoon", startHour: 12, endHour: 17 },
  { id: "evening", label: "Evening", startHour: 17, endHour: 22 },
  { id: "late-night", label: "Late night", startHour: 22, endHour: 24 },
] as const;

export interface TimeOfDayBucket {
  id: string;
  label: string;
  sessions: number;
  avgAccuracy: number | null;
}

/** Buckets by UTC hour, same convention as streaks.ts pending per-user timezone support
 * (docs/OPEN_QUESTIONS.md #10) — consistent, if not locally personalized yet. */
export function timeOfDayBreakdown(sessions: SessionRow[]): TimeOfDayBucket[] {
  return TIME_BUCKETS.map((bucket) => {
    const inBucket = sessions.filter((s) => {
      const hour = new Date(s.played_at).getUTCHours();
      return bucket.id === "late-night"
        ? hour >= bucket.startHour
        : hour >= bucket.startHour && hour < bucket.endHour;
    });
    return {
      id: bucket.id,
      label: bucket.label,
      sessions: inBucket.length,
      avgAccuracy: inBucket.length ? average(inBucket.map((s) => s.accuracy ?? 0)) : null,
    };
  });
}

/** Ignores buckets with too few sessions to mean anything — a single lucky 100% at 3am shouldn't
 * declare "you're a night owl." */
const MIN_BUCKET_SAMPLE = 3;

export function bestTimeOfDay(buckets: TimeOfDayBucket[]): TimeOfDayBucket | null {
  const eligible = buckets.filter((b) => b.sessions >= MIN_BUCKET_SAMPLE && b.avgAccuracy !== null);
  if (eligible.length === 0) return null;
  return eligible.reduce((best, b) => (b.avgAccuracy! > best.avgAccuracy! ? b : best));
}

export interface OverallInsight {
  totalSessions: number;
  totalTimeMs: number;
  overallAvgAccuracy: number | null;
  mostPlayedGame: GameId | null;
  mostImprovedGame: GameId | null;
  timeOfDay: TimeOfDayBucket[];
  bestTimeOfDay: TimeOfDayBucket | null;
}

export function overallInsight(sessions: SessionRow[], perGame: Record<GameId, PerGameInsight>): OverallInsight {
  const totalSessions = sessions.length;
  const totalTimeMs = sessions.reduce((sum, s) => sum + s.duration_ms, 0);
  const accuracies = sessions.map((s) => s.accuracy ?? 0);

  const played = GAMES.map((g) => perGame[g.id]).filter((p) => p.totalSessions > 0);
  const mostPlayedGame = played.length
    ? played.reduce((best, p) => (p.totalSessions > best.totalSessions ? p : best)).gameId
    : null;

  const improvable = played.filter((p) => p.recentTrendPct !== null);
  const mostImprovedGame = improvable.length
    ? improvable.reduce((best, p) => (p.recentTrendPct! > best.recentTrendPct! ? p : best)).gameId
    : null;

  const timeOfDay = timeOfDayBreakdown(sessions);

  return {
    totalSessions,
    totalTimeMs,
    overallAvgAccuracy: totalSessions ? average(accuracies) : null,
    mostPlayedGame,
    mostImprovedGame: mostImprovedGame && improvable.find((p) => p.gameId === mostImprovedGame)!.recentTrendPct! > 0
      ? mostImprovedGame
      : null,
    timeOfDay,
    bestTimeOfDay: bestTimeOfDay(timeOfDay),
  };
}

export interface Suggestion {
  gameId: GameId | null;
  title: string;
  detail: string;
  /** Higher sorts first — lets callers cap the list to the top N without losing priority order. */
  priority: number;
}

const STALE_DAYS = 7;
const DECLINE_THRESHOLD_PCT = -8;

/**
 * Ranked, concrete "what to work on" list — the whole point of Insights per your ask, not just a
 * stats dump. Every rule below reads only from data already computed above (no new queries), and
 * every rule is a plain comparison so it's easy to unit test and to add to later.
 */
export function generateSuggestions(perGame: Record<GameId, PerGameInsight>, now: Date = new Date()): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const nowMs = now.getTime();
  const played = GAMES.map((g) => perGame[g.id]).filter((p) => p.totalSessions > 0);

  const neverPlayed = GAMES.filter((g) => perGame[g.id].totalSessions === 0);
  if (played.length > 0 && neverPlayed.length > 0) {
    for (const game of neverPlayed) {
      suggestions.push({
        gameId: game.id,
        title: `Try ${game.name}`,
        detail: `You haven't played ${game.category} yet — it's one of the 5 categories behind your Brain Score.`,
        priority: 20,
      });
    }
  }

  for (const p of played) {
    if (p.recentTrendPct !== null && p.recentTrendPct <= DECLINE_THRESHOLD_PCT) {
      suggestions.push({
        gameId: p.gameId,
        title: `${getGame(p.gameId).name} accuracy is slipping`,
        detail: `Down ${Math.abs(p.recentTrendPct)} points over your last ${TREND_WINDOW} sessions — a few focused rounds should turn it back around.`,
        priority: 50,
      });
    }
  }

  for (const p of played) {
    if (!p.lastPlayedAt) continue;
    const daysSince = (nowMs - new Date(p.lastPlayedAt).getTime()) / MS_PER_DAY;
    if (daysSince >= STALE_DAYS) {
      suggestions.push({
        gameId: p.gameId,
        title: `Revisit ${getGame(p.gameId).name}`,
        detail: `It's been ${Math.floor(daysSince)} days since your last round — momentum fades fast when a category goes untouched.`,
        priority: 30,
      });
    }
  }

  if (played.length > 0) {
    const weakest = played.reduce((worst, p) => {
      const score = categoryScore(p.avgAccuracy ?? 0, p.currentDifficultyLevel ?? 1);
      const worstScore = categoryScore(worst.avgAccuracy ?? 0, worst.currentDifficultyLevel ?? 1);
      return score < worstScore ? p : worst;
    });
    suggestions.push({
      gameId: weakest.gameId,
      title: `${getGame(weakest.gameId).name} is your weakest link`,
      detail: `Its category score is the lowest of everything you've played — the fastest way to raise your overall Brain Elo is to close this gap rather than push a strong category further.`,
      priority: 40,
    });
  }

  return suggestions.sort((a, b) => b.priority - a.priority);
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
