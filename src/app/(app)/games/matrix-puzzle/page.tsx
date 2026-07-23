import { createClient } from "@/lib/supabase/server";
import { MatrixPuzzleGame } from "./matrix-puzzle-game";

export default async function MatrixPuzzlePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: stat } = await supabase
    .from("user_stats")
    .select("difficulty_level, best_score")
    .eq("user_id", user.id)
    .eq("game_id", "matrix_puzzle")
    .maybeSingle();

  return (
    <MatrixPuzzleGame initialDifficultyLevel={stat?.difficulty_level ?? 1} bestScore={stat?.best_score ?? 0} />
  );
}
