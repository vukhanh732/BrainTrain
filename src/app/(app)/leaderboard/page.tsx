import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getLeaderboard, getLeaderboardRank } from "@/lib/leaderboard";
import { LeaderboardOptInForm } from "@/components/leaderboard-optin-form";
import { LeaderboardRow } from "@/components/leaderboard-row";

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name, brain_elo, show_on_leaderboard")
    .eq("user_id", user.id)
    .maybeSingle();

  const isOptedIn = profile?.show_on_leaderboard ?? false;
  const eloScore = profile?.brain_elo ?? 0;

  const [entries, ownRank] = await Promise.all([
    getLeaderboard(50),
    isOptedIn ? getLeaderboardRank(eloScore) : Promise.resolve(null),
  ]);

  return (
    <div>
      <div className="mb-8">
        <Link href="/dashboard" className="text-xs font-bold text-text-dim transition-colors hover:text-text">
          ← Back to dashboard
        </Link>
        <h1 className="mt-3 font-display text-[30px] font-bold text-text">Leaderboard</h1>
        <p className="mt-1 text-sm text-text-dim">Top Brain Elo ranks across everyone who&apos;s opted in.</p>
      </div>

      {!isOptedIn && (
        <div className="mb-6 rounded-[20px] bg-surface p-5.5">
          <div className="mb-3 text-sm font-semibold text-text">Join the leaderboard</div>
          <LeaderboardOptInForm username={profile?.display_name ?? ""} />
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-[20px] bg-surface p-5.5">
        {entries.length === 0 && (
          <p className="py-6 text-center text-sm text-text-dim">
            No one&apos;s on the board yet — be the first to play and opt in.
          </p>
        )}
        {entries.map((entry) => (
          <LeaderboardRow
            key={entry.userId}
            entry={entry}
            highlight={entry.userId === user.id}
            label={entry.userId === user.id ? "You" : entry.displayName}
          />
        ))}
        {isOptedIn && ownRank && ownRank > entries.length && (
          <>
            <div className="py-1 text-center text-text-faint">···</div>
            <LeaderboardRow
              entry={{ rank: ownRank, displayName: profile?.display_name ?? "You", eloScore }}
              highlight
              label="You"
            />
          </>
        )}
      </div>
    </div>
  );
}
