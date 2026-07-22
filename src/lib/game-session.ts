"use server";

import { createClient } from "@/lib/supabase/server";
import { recordPlayForStreak } from "@/lib/streaks";
import { categoryScore, nextDifficultyLevel } from "@/lib/scoring";
import type { GameId } from "@/lib/supabase/database.types";

export interface RecordSessionInput {
  gameId: GameId;
  score: number;
  accuracy: number; // 0-1
  durationMs: number;
  difficultyLevel: number; // the level this round was played at
  settingsUsed?: Record<string, unknown>;
}

export interface RecordSessionResult {
  isNewBest: boolean;
  nextDifficultyLevel: number;
  brainScore: number;
}

/**
 * The single write path for "a round finished" across all 5 games. User identity always comes
 * from the server-side session (never trust a client-supplied user id) — this is also the
 * boundary where free vs. premium settings enforcement will happen once game customization
 * ships (build step 6): a free user's settingsUsed must be coerced to the fixed defaults here,
 * not just hidden in the UI.
 */
export async function recordGameSession(input: RecordSessionInput): Promise<RecordSessionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const { data: existingStat } = await supabase
    .from("user_stats")
    .select("best_score, last_score, difficulty_level")
    .eq("user_id", user.id)
    .eq("game_id", input.gameId)
    .maybeSingle();

  const isNewBest = input.score > (existingStat?.best_score ?? 0);
  const newBestScore = Math.max(existingStat?.best_score ?? 0, input.score);
  const newLevel = nextDifficultyLevel(input.accuracy, existingStat?.difficulty_level ?? 1);

  await supabase.from("game_sessions").insert({
    user_id: user.id,
    game_id: input.gameId,
    score: input.score,
    accuracy: input.accuracy,
    duration_ms: input.durationMs,
    difficulty_level: input.difficultyLevel,
    settings_used: input.settingsUsed ?? {},
  });

  await supabase.from("user_stats").upsert(
    {
      user_id: user.id,
      game_id: input.gameId,
      best_score: newBestScore,
      last_score: input.score,
      difficulty_level: newLevel,
      last_accuracy: input.accuracy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,game_id" }
  );

  const brainScore = await recomputeBrainScore(supabase, user.id);
  await recordPlayForStreak(supabase, user.id);

  return { isNewBest, nextDifficultyLevel: newLevel, brainScore };
}

async function recomputeBrainScore(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<number> {
  const { data: stats } = await supabase
    .from("user_stats")
    .select("difficulty_level, last_accuracy")
    .eq("user_id", userId);

  const playedStats = (stats ?? []).filter((s) => s.last_accuracy !== null);
  const brainScore = playedStats.length
    ? Math.round(
        playedStats.reduce(
          (sum, s) => sum + categoryScore(s.last_accuracy ?? 0, s.difficulty_level),
          0
        ) / playedStats.length
      )
    : 0;

  await supabase
    .from("user_profiles")
    .update({ brain_score: brainScore, updated_at: new Date().toISOString() })
    .eq("user_id", userId);

  return brainScore;
}
