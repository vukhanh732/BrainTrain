import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { GAMES } from "@/lib/games";
import {
  generateSuggestions,
  overallInsight,
  perGameInsight,
  replayEloHistory,
  type PerGameInsight,
  type SessionRow,
} from "@/lib/insights";
import { LineChart, Sparkline, BarChart } from "@/components/insights-charts";
import type { GameId } from "@/lib/supabase/database.types";

function formatDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

function formatRelativeDays(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

function formatPct(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

export default async function InsightsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows } = await supabase
    .from("game_sessions")
    .select("game_id, score, accuracy, duration_ms, difficulty_level, played_at")
    .eq("user_id", user.id)
    .order("played_at", { ascending: true });

  const sessions: SessionRow[] = rows ?? [];
  const now = new Date();

  const perGame = Object.fromEntries(
    GAMES.map((g) => [g.id, perGameInsight(sessions, g.id, now)])
  ) as Record<GameId, PerGameInsight>;
  const overall = overallInsight(sessions, perGame);
  const eloHistory = replayEloHistory(sessions);
  const suggestions = generateSuggestions(perGame, now).slice(0, 5);

  if (sessions.length === 0) {
    return (
      <div>
        <div className="mb-8">
          <Link href="/dashboard" className="text-xs font-bold text-text-dim transition-colors hover:text-text">
            ← Back to dashboard
          </Link>
          <h1 className="mt-3 font-display text-[30px] font-bold text-text">Insights</h1>
        </div>
        <div className="rounded-[20px] bg-surface p-9 text-center">
          <p className="text-sm text-text-dim">
            Play a round in any game to start building your insights — stats, trends, and
            suggestions all come from your session history.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-block rounded-xl bg-maths px-5 py-2.5 text-sm font-bold text-[#241000] transition-transform active:scale-95"
          >
            Go play
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <Link href="/dashboard" className="text-xs font-bold text-text-dim transition-colors hover:text-text">
          ← Back to dashboard
        </Link>
        <h1 className="mt-3 font-display text-[30px] font-bold text-text">Insights</h1>
        <p className="mt-1 text-sm text-text-dim">Every stat below comes from your own session history.</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <SummaryStat label="Total rounds" value={String(overall.totalSessions)} />
        <SummaryStat label="Time trained" value={formatDuration(overall.totalTimeMs)} />
        <SummaryStat label="Overall accuracy" value={formatPct(overall.overallAvgAccuracy)} />
        <SummaryStat
          label="Best time to play"
          value={overall.bestTimeOfDay ? overall.bestTimeOfDay.label : "Play more to find out"}
        />
      </div>

      <div className="mb-6 rounded-[20px] bg-surface p-5.5">
        <div className="mb-4 text-[17px] font-extrabold text-text">Brain Elo over time</div>
        <LineChart values={eloHistory.map((p) => p.elo)} colorVar="var(--color-maths)" minY={0} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4.5 sm:grid-cols-2">
        <div className="rounded-[20px] bg-surface p-5.5">
          <div className="mb-4 text-[17px] font-extrabold text-text">Accuracy by time of day</div>
          <BarChart
            colorVar="var(--color-focus)"
            bars={overall.timeOfDay.map((b) => ({
              label: b.label,
              value: b.avgAccuracy !== null ? Math.round(b.avgAccuracy * 100) : null,
              sublabel: b.sessions > 0 ? `${b.sessions} play${b.sessions === 1 ? "" : "s"}` : undefined,
            }))}
          />
        </div>

        <div className="rounded-[20px] bg-surface p-5.5">
          <div className="mb-4 text-[17px] font-extrabold text-text">What to work on</div>
          {suggestions.length === 0 ? (
            <p className="text-xs text-text-dim">
              Nothing stands out yet — keep playing across all 5 games for suggestions to appear.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {suggestions.map((s, i) => {
                const game = s.gameId ? GAMES.find((g) => g.id === s.gameId) : null;
                const content = (
                  <>
                    <div className="text-[13px] font-bold text-text">{s.title}</div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-text-dim">{s.detail}</div>
                  </>
                );
                return (
                  <li key={i} className="rounded-xl bg-surface-raised p-3.5">
                    {game?.route ? <Link href={game.route}>{content}</Link> : content}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
        {GAMES.map((game) => {
          const stat = perGame[game.id];
          return (
            <div key={game.id} className="rounded-[20px] bg-surface p-5.5">
              <div className="mb-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold text-[#1a1a1a]"
                    style={{ background: game.colorVar }}
                  >
                    {game.glyph}
                  </div>
                  <div className="text-[15px] font-extrabold text-text">{game.name}</div>
                </div>
                {game.route && (
                  <Link href={game.route} className="text-[11px] font-bold text-text-faint hover:text-text">
                    Play →
                  </Link>
                )}
              </div>

              {stat.totalSessions === 0 ? (
                <p className="py-3 text-xs text-text-dim">Not played yet.</p>
              ) : (
                <>
                  <div className="mb-3.5 grid grid-cols-3 gap-2.5">
                    <MiniStat label="Rounds" value={String(stat.totalSessions)} />
                    <MiniStat label="Best score" value={String(stat.bestScore)} />
                    <MiniStat label="Best accuracy" value={formatPct(stat.bestAccuracy)} />
                    <MiniStat label="Avg accuracy" value={formatPct(stat.avgAccuracy)} />
                    <MiniStat label="Difficulty" value={`${stat.currentDifficultyLevel}/5`} />
                    <MiniStat
                      label="Trend"
                      value={stat.recentTrendPct === null ? "—" : `${stat.recentTrendPct > 0 ? "+" : ""}${stat.recentTrendPct}%`}
                    />
                  </div>
                  <Sparkline
                    values={stat.accuracyHistory.map((p) => p.accuracy)}
                    colorVar={game.colorVar}
                  />
                  <div className="mt-2 flex items-center justify-between text-[10.5px] text-text-faint">
                    <span>{stat.sessionsLast7Days} in the last 7 days</span>
                    <span>Last played {formatRelativeDays(stat.lastPlayedAt!, now)}</span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-surface px-4 py-4">
      <div className="text-[10.5px] font-bold tracking-wide text-text-faint">{label.toUpperCase()}</div>
      <div className="mt-1 font-display text-lg font-bold text-text">{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-raised px-2.5 py-2 text-center">
      <div className="text-[9.5px] text-text-faint">{label}</div>
      <div className="text-[13px] font-extrabold text-text">{value}</div>
    </div>
  );
}
