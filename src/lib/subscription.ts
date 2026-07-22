import { createClient } from "@/lib/supabase/server";

export type PlanStatus = "free" | "premium";

const ACTIVE_STATUSES = new Set(["active", "trialing"]);

/**
 * The single source of truth for premium gating. Always call this server-side (route handlers,
 * server actions, server components) — never trust a client-supplied plan flag. Until Stripe is
 * wired up (build step 5) no `subscriptions` row will ever have an active/trialing status, so
 * every account resolves to "free", which is the correct behavior for a not-yet-monetized app.
 */
export async function getSubscriptionStatus(userId: string): Promise<PlanStatus> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();

  return data?.status && ACTIVE_STATUSES.has(data.status) ? "premium" : "free";
}
