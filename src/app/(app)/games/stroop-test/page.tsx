import { createClient } from "@/lib/supabase/server";
import { StroopTestGame } from "./stroop-test-game";

export default async function StroopTestPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: stat } = await supabase
    .from("user_stats")
    .select("difficulty_level, best_score")
    .eq("user_id", user.id)
    .eq("game_id", "stroop_test")
    .maybeSingle();

  return (
    <StroopTestGame initialDifficultyLevel={stat?.difficulty_level ?? 1} bestScore={stat?.best_score ?? 0} />
  );
}
