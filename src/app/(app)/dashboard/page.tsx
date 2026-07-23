import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSubscriptionStatus } from "@/lib/subscription";
import { GAMES, getGame } from "@/lib/games";
import { categoryScore } from "@/lib/scoring";
import { getEloRank } from "@/lib/elo";
import { getGlobalRank, getLeaderboard, getLeaderboardRank } from "@/lib/leaderboard";
import { daysAgoIso } from "@/lib/streaks";
import { LeaderboardOptInForm } from "@/components/leaderboard-optin-form";
import { LeaderboardRow } from "@/components/leaderboard-row";
import { NotifyMeButton } from "@/components/notify-me-button";

function ProgressRing({ value, colorVar, size = 44 }: { value: number; colorVar: string; size?: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dash = Math.max(0, Math.min(1, value)) * circumference;

  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        stroke={colorVar}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference}`}
        transform="rotate(-90 50 50)"
      />
    </svg>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-surface px-5 py-4.5">
      <div className="text-[11px] font-bold tracking-wide text-text-faint">{label.toUpperCase()}</div>
      <div className="mt-1 font-display text-xl font-bold text-text">{value}</div>
    </div>
  );
}

const PRO_BADGE = (
  <div className="rounded-[20px] bg-gradient-to-br from-premium-from to-premium-to px-2.5 py-1 text-[10px] font-bold text-[#3a1c00]">
    PRO
  </div>
);

const UPGRADE_BENEFITS = [
  { icon: "🔥", label: "Streaks & freezes" },
  { icon: "🎯", label: "Daily challenge" },
  { icon: "📊", label: "On-demand insights" },
  { icon: "⚙️", label: "Custom difficulty" },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const weekAgoIso = daysAgoIso(7);

  const [{ data: profile }, { data: stats }, plan, { count: weekCount }, { data: streak }] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("display_name, brain_elo, show_on_leaderboard")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_stats")
      .select("game_id, best_score, last_score, difficulty_level, last_accuracy")
      .eq("user_id", user.id),
    getSubscriptionStatus(user.id),
    supabase
      .from("game_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("played_at", weekAgoIso),
    supabase
      .from("user_streaks")
      .select("current_streak, longest_streak, streak_freezes_available")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const isFree = plan === "free";
  const statsByGame = new Map((stats ?? []).map((s) => [s.game_id, s]));
  const hasAnyData = statsByGame.size > 0;
  const eloScore = profile?.brain_elo ?? 0;
  const eloRank = getEloRank(eloScore);
  const isOptedIn = profile?.show_on_leaderboard ?? false;

  const playedStats = (stats ?? []).filter((s) => s.last_accuracy !== null);
  const bestStat = playedStats.reduce<(typeof playedStats)[number] | null>((best, s) => {
    const score = categoryScore(s.last_accuracy ?? 0, s.difficulty_level);
    const bestScore = best ? categoryScore(best.last_accuracy ?? 0, best.difficulty_level) : -1;
    return score > bestScore ? s : best;
  }, null);
  const bestCategory = bestStat ? getGame(bestStat.game_id).category : null;

  const [globalRank, leaderboardTop, ownLeaderboardRank] = await Promise.all([
    getGlobalRank(eloScore),
    getLeaderboard(3),
    isOptedIn ? getLeaderboardRank(eloScore) : Promise.resolve(null),
  ]);

  return (
    <div>
      <div className="mb-9 flex flex-col gap-3">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-maths/40 bg-maths/15 px-3.5 py-1.5 text-xs font-bold text-maths">
          <span className="h-1.5 w-1.5 rounded-full bg-maths" />
          {isFree ? "FREE PLAN" : "PREMIUM"}
        </div>
        <h1 className="font-display text-[34px] font-bold leading-tight text-text">
          {profile?.display_name ? `Welcome back, ${profile.display_name}` : "Welcome back!"}
        </h1>
        <p className="text-[15px] text-text-dim">
          {hasAnyData
            ? "Here's how your training is going."
            : "Play your first game to start climbing the Brain Elo ranks."}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-[280px_1fr]">
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-[24px] border p-7"
          style={{ borderColor: hasAnyData ? `color-mix(in oklch, ${eloRank.tier.colorVar} 25%, transparent)` : undefined }}
        >
          <div className="relative flex items-center justify-center">
            <ProgressRing value={hasAnyData ? eloRank.progress : 0} colorVar={eloRank.tier.colorVar} size={132} />
            <div className="absolute flex flex-col items-center">
              <div className="font-sans text-[34px] font-extrabold tabular-nums text-text">
                {hasAnyData ? eloScore : "—"}
              </div>
            </div>
          </div>
          {hasAnyData ? (
            <>
              <div
                className="rounded-full px-3.5 py-1 text-[13px] font-extrabold tracking-wide"
                style={
                  eloRank.tier.id === "challenger"
                    ? { background: "linear-gradient(135deg, var(--color-premium-from), var(--color-premium-to))", color: "#3a1c00" }
                    : { color: eloRank.tier.colorVar, background: `color-mix(in oklch, ${eloRank.tier.colorVar} 15%, transparent)` }
                }
              >
                {eloRank.displayName.toUpperCase()}
              </div>
              <div className="text-[11px] text-text-faint">
                {eloRank.pointsToNext !== null
                  ? `${eloRank.pointsToNext} pts to next rank`
                  : "Top rank reached"}
              </div>
            </>
          ) : (
            <div className="text-[12.5px] font-bold tracking-wide text-text-dim">BRAIN ELO</div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {GAMES.map((game) => {
            const stat = statsByGame.get(game.id);
            const playable = game.route !== null;
            const tile = (
              <div
                className={`flex h-full flex-col items-center rounded-[18px] bg-surface px-3 py-5.5 text-center transition-transform ${
                  playable ? "hover:-translate-y-1" : ""
                }`}
              >
                <div className="relative flex items-center justify-center">
                  {stat && <ProgressRing value={Math.min(1, stat.best_score / 100)} colorVar={game.colorVar} size={56} />}
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-extrabold text-[#1a1a1a] ${
                      stat ? "absolute" : ""
                    } ${playable ? "" : "opacity-35"}`}
                    style={{ background: game.colorVar }}
                  >
                    {game.glyph}
                  </div>
                </div>
                <div
                  className={`mt-3 font-display text-[13.5px] font-semibold ${playable ? "text-text" : "text-text-dim"}`}
                >
                  {game.name}
                </div>
                {playable ? (
                  <div className="mt-0.5 text-[11px] text-text-faint">
                    {stat ? `Best ${stat.best_score} · Last ${stat.last_score ?? "—"}` : "Not played yet"}
                  </div>
                ) : (
                  <>
                    <div className="mt-0.5 text-[11px] text-text-faint">Coming soon</div>
                    <NotifyMeButton colorVar={game.colorVar} />
                  </>
                )}
              </div>
            );
            return playable ? (
              <Link key={game.id} href={game.route!}>
                {tile}
              </Link>
            ) : (
              <div key={game.id}>{tile}</div>
            );
          })}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <StatCard label="Games this week" value={String(weekCount ?? 0)} />
        <StatCard label="Best category" value={bestCategory ?? "Play to find out"} />
        <StatCard label="Global rank" value={globalRank ? `#${globalRank}` : "Play to get ranked"} />
      </div>

      <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
        <div className="rounded-[20px] bg-surface p-5.5">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">🔥</span>
              <span className="text-[17px] font-extrabold text-text">Streak</span>
            </div>
            {isFree ? (
              PRO_BADGE
            ) : (
              <div className="text-2xl font-extrabold tabular-nums text-text">
                {streak?.current_streak ?? 0}
              </div>
            )}
          </div>
          <div className="mb-3.5 flex gap-2">
            {Array.from({ length: 7 }).map((_, i) => {
              const filled = !isFree && i >= 7 - Math.min(streak?.current_streak ?? 0, 7);
              return (
                <div
                  key={i}
                  className="h-6 w-6 rounded-md"
                  style={{ background: filled ? "var(--color-maths)" : "rgba(255,255,255,0.06)" }}
                />
              );
            })}
          </div>
          {isFree ? (
            <>
              <div className="mb-4 text-xs text-text-dim">Play daily to build a streak</div>
              <div className="w-fit rounded-[20px] bg-gradient-to-br from-premium-from to-premium-to px-4.5 py-2 text-xs font-bold text-[#3a1c00]">
                Unlock Premium
              </div>
            </>
          ) : (
            <div className="text-xs text-text-dim">
              {streak && streak.current_streak > 0
                ? `${streak.longest_streak} day best · ${streak.streak_freezes_available} freeze${streak.streak_freezes_available === 1 ? "" : "s"} left`
                : "Play today to start a streak"}
            </div>
          )}
        </div>

        <div className="rounded-[20px] bg-surface p-5.5">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="text-[17px] font-extrabold text-text">Insights</div>
            <div className="rounded-[20px] bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-text-faint">
              COMING SOON
            </div>
          </div>
          <div className="mb-3.5 flex flex-wrap gap-2">
            {["Today", "Week", "Month", "Custom"].map((label) => (
              <div
                key={label}
                className="rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-text-faint"
              >
                {label}
              </div>
            ))}
          </div>
          <div className="text-xs text-text-dim">
            See your best time of day and biggest gains, for any range you pick — not built yet.
          </div>
        </div>
      </div>

      <div className="mt-4.5 rounded-[20px] bg-surface p-5.5">
        <div className="mb-4 flex items-center justify-between">
          <div className="text-[17px] font-extrabold text-text">Leaderboard</div>
          <Link href="/leaderboard" className="text-xs font-bold text-maths transition-colors hover:underline">
            View full leaderboard
          </Link>
        </div>

        {!isOptedIn ? (
          <LeaderboardOptInForm username={profile?.display_name ?? ""} />
        ) : leaderboardTop.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-dim">
            No one&apos;s on the board yet — keep playing to be the first.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {leaderboardTop.map((entry) => (
              <LeaderboardRow
                key={entry.userId}
                entry={entry}
                highlight={entry.userId === user.id}
                label={entry.userId === user.id ? "You" : entry.displayName}
              />
            ))}
            {ownLeaderboardRank && ownLeaderboardRank > leaderboardTop.length && (
              <>
                <div className="py-1 text-center text-text-faint">···</div>
                <LeaderboardRow
                  entry={{ rank: ownLeaderboardRank, displayName: profile?.display_name ?? "You", eloScore }}
                  highlight
                  label="You"
                />
              </>
            )}
          </div>
        )}
      </div>

      {isFree && (
        <div className="mt-4.5 rounded-[24px] border border-[#FFD76A]/20 bg-gradient-to-br from-surface to-surface-raised p-7">
          <div className="mb-1 text-xs font-bold tracking-wide text-[#FFD76A]">BRAIN TRAINER PREMIUM</div>
          <h3 className="mb-4 font-display text-xl font-bold text-text">
            Unlock the tools that make progress stick
          </h3>
          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {UPGRADE_BENEFITS.map((b) => (
              <div key={b.label} className="flex items-center gap-2.5 text-sm font-semibold text-text-dim">
                <span>{b.icon}</span>
                {b.label}
              </div>
            ))}
          </div>
          <div className="w-fit rounded-2xl bg-gradient-to-br from-premium-from to-premium-to px-6 py-3 text-sm font-bold text-[#3a1c00]">
            Upgrade to Premium
          </div>
        </div>
      )}
    </div>
  );
}
