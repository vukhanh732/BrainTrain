import { createClient } from "@/lib/supabase/server";
import { TypingFlowGame } from "./typing-flow-game";

export default async function TypingFlowPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: stat } = await supabase
    .from("user_stats")
    .select("difficulty_level, best_score")
    .eq("user_id", user.id)
    .eq("game_id", "typing_flow")
    .maybeSingle();

  return (
    <TypingFlowGame
      initialDifficultyLevel={stat?.difficulty_level ?? 1}
      bestScore={stat?.best_score ?? 0}
    />
  );
}
