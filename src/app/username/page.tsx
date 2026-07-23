import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UsernameForm } from "./username-form";

export default async function UsernamePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile?.display_name) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-8">
      <div className="w-full max-w-[380px]">
        <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">One last thing</h1>
        <p className="mb-7 text-[13px] text-text-dim">
          Pick a username before you start training — this is what shows up on the leaderboard.
        </p>
        <UsernameForm />
      </div>
    </div>
  );
}
