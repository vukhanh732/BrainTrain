import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSubscriptionStatus } from "@/lib/subscription";
import { GAMES } from "@/lib/games";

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

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: stats }, plan] = await Promise.all([
    supabase.from("user_profiles").select("display_name, brain_score").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("user_stats")
      .select("game_id, best_score, last_score, difficulty_level")
      .eq("user_id", user.id),
    getSubscriptionStatus(user.id),
  ]);

  const isFree = plan === "free";
  const statsByGame = new Map((stats ?? []).map((s) => [s.game_id, s]));
  const hasAnyData = statsByGame.size > 0;
  const brainScore = profile?.brain_score ?? 0;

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
            : "Play your first game to start building your Brain Score."}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-[280px_1fr]">
        <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] border border-maths/20 bg-surface p-7">
          <div className="relative flex items-center justify-center">
            <ProgressRing value={hasAnyData ? brainScore / 1000 : 0} colorVar="var(--color-maths)" size={132} />
            <div className="absolute font-sans text-[38px] font-extrabold tabular-nums text-text">
              {hasAnyData ? Math.round(brainScore) : "—"}
            </div>
          </div>
          <div className="text-[12.5px] font-bold tracking-wide text-text-dim">BRAIN SCORE</div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {GAMES.map((game) => {
            const stat = statsByGame.get(game.id);
            const playable = game.route !== null;
            const tile = (
              <div className="flex h-full flex-col items-center rounded-[18px] bg-surface px-3 py-5.5 text-center transition-transform hover:-translate-y-1">
                <div className="relative flex items-center justify-center">
                  {stat && <ProgressRing value={Math.min(1, stat.best_score / 100)} colorVar={game.colorVar} size={56} />}
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-extrabold text-[#1a1a1a] ${stat ? "absolute" : ""}`}
                    style={{ background: game.colorVar }}
                  >
                    {game.glyph}
                  </div>
                </div>
                <div className="mt-3 font-display text-[13.5px] font-semibold text-text">{game.name}</div>
                <div className="mt-0.5 text-[11px] text-text-faint">
                  {!playable
                    ? "Coming soon"
                    : stat
                      ? `Best ${stat.best_score} · Last ${stat.last_score ?? "—"}`
                      : "Not played yet"}
                </div>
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

      <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-[20px] bg-surface p-5.5">
          <div
            className="h-5.5 w-5.5 shrink-0 rounded-[10px_10px_10px_2px] bg-white/25"
            style={{ transform: "rotate(-8deg)" }}
          />
          <div className="flex-1">
            <div className="text-[17px] font-extrabold text-text">Streak locked</div>
            <div className="text-xs text-text-dim">Play daily to build a streak</div>
          </div>
          <div className="rounded-[20px] bg-gradient-to-br from-premium-from to-premium-to px-2.5 py-1 text-[10px] font-bold text-[#3a1c00]">
            PRO
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[20px] bg-surface p-5.5">
          <div className="opacity-50 blur-[6px]">
            <div className="mb-1.5 font-display text-[15px] font-semibold text-text">
              Your best time of day
            </div>
            <div className="text-[13px] text-text-dim">Accuracy peaks in the evening</div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 px-5">
            <div className="text-center">
              <div className="mb-2.5 font-display text-sm font-semibold text-text">
                Unlock insights
              </div>
              <div className="rounded-[20px] bg-gradient-to-br from-premium-from to-premium-to px-4.5 py-2 text-xs font-bold text-[#3a1c00]">
                Unlock Premium
              </div>
            </div>
          </div>
        </div>
      </div>

      {isFree && (
        <p className="mt-6 text-center text-xs text-text-faint">
          All 5 games are free forever. Premium adds streaks, daily quests, custom settings, and
          on-demand insights.
        </p>
      )}
    </div>
  );
}
