"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SetUsernameState = { error: string | null };

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

export async function setUsername(
  _prevState: SetUsernameState,
  formData: FormData
): Promise<SetUsernameState> {
  const username = String(formData.get("username") ?? "").trim();

  if (!USERNAME_PATTERN.test(username)) {
    return { error: "3-20 characters: letters, numbers, and underscores only." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "You need to be signed in." };
  }

  const { error } = await supabase
    .from("user_profiles")
    .update({ display_name: username, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { error: "That username is taken — try another." };
    }
    return { error: "Something went wrong. Please try again." };
  }

  redirect("/dashboard");
}

export async function optInToLeaderboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("user_profiles")
    .update({ show_on_leaderboard: true, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  revalidatePath("/dashboard");
  revalidatePath("/leaderboard");
}
