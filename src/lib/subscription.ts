export type PlanStatus = "free" | "premium";

/**
 * The single source of truth for premium gating. Always call this server-side (route handlers,
 * server actions, server components) — never trust a client-supplied plan flag.
 *
 * TEMPORARY: forced to "premium" for everyone at your request, so you can preview premium UI
 * before Stripe (build step 5) exists. The real DB-backed check (`subscriptions.status` is
 * `active`/`trialing`) is what this should go back to once billing is wired up.
 */
export async function getSubscriptionStatus(userId: string): Promise<PlanStatus> {
  void userId;
  return "premium";
}
