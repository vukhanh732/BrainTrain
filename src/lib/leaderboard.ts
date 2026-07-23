import { createAdminClient } from "@/lib/supabase/server";

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  eloScore: number;
  rank: number;
}

const DISPLAY_NAME_FALLBACK = "Player";

/**
 * Cross-user rank/leaderboard reads need the admin client: RLS on user_profiles only exposes
 * opted-in rows (or your own) to a regular session client, but a user's rank must be computed
 * against every player, not just the ones visible to them.
 *
 * Ranked by brain_elo (the persistent, grind-based rank), not brain_score (a live per-game skill
 * snapshot that can swing session to session) — see src/lib/elo.ts.
 */
async function countHigherScores(eloScore: number, optedInOnly: boolean): Promise<number> {
  const admin = createAdminClient();
  const query = admin
    .from("user_profiles")
    .select("user_id", { count: "exact", head: true })
    .gt("brain_elo", eloScore);

  const { count } = optedInOnly ? await query.eq("show_on_leaderboard", true) : await query;
  return count ?? 0;
}

/** Rank among every player, regardless of leaderboard opt-in — used for the personal quick stat. */
export async function getGlobalRank(eloScore: number): Promise<number | null> {
  if (eloScore <= 0) return null;
  return (await countHigherScores(eloScore, false)) + 1;
}

/** Rank within the public (opted-in) leaderboard only — used to place "you" on the preview/full list. */
export async function getLeaderboardRank(eloScore: number): Promise<number | null> {
  if (eloScore <= 0) return null;
  return (await countHigherScores(eloScore, true)) + 1;
}

export async function getLeaderboard(limit: number): Promise<LeaderboardEntry[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("user_profiles")
    .select("user_id, display_name, brain_elo")
    .eq("show_on_leaderboard", true)
    .gt("brain_elo", 0)
    .order("brain_elo", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row, i) => ({
    userId: row.user_id,
    displayName: row.display_name ?? DISPLAY_NAME_FALLBACK,
    eloScore: row.brain_elo,
    rank: i + 1,
  }));
}
