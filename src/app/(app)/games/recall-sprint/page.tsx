import { createClient } from "@/lib/supabase/server";
import { RecallSprintGame } from "./recall-sprint-game";

export default async function RecallSprintPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: stat } = await supabase
    .from("user_stats")
    .select("best_score")
    .eq("user_id", user.id)
    .eq("game_id", "recall_sprint")
    .maybeSingle();

  return <RecallSprintGame bestScore={stat?.best_score ?? 0} />;
}
