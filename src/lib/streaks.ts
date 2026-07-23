import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const FREEZE_REFILL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface StreakState {
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  streak_freezes_available: number;
  streak_freeze_used_on: string | null;
  freezes_reset_on: string;
}

/**
 * Pure decision logic for "the user played today" — kept separate from the Supabase read/write
 * so the trickiest part (freeze consumption, exactly-one-day-missed detection, weekly refill)
 * is unit-testable without a live database. Returns `null` if nothing needs to change (already
 * recorded today).
 */
export function computeStreakUpdate(streak: StreakState, today: string): StreakState | null {
  if (streak.last_active_date === today) {
    return null;
  }

  const daysSinceLastPlay = streak.last_active_date
    ? daysBetween(streak.last_active_date, today)
    : null;

  let currentStreak: number;
  let freezesAvailable = streak.streak_freezes_available;
  let freezeUsedOn = streak.streak_freeze_used_on;

  if (daysSinceLastPlay === null || daysSinceLastPlay === 1) {
    currentStreak = streak.current_streak + 1;
  } else if (daysSinceLastPlay === 2 && freezesAvailable > 0) {
    // Exactly one day missed and a freeze is available: auto-consume it, streak continues.
    currentStreak = streak.current_streak + 1;
    freezesAvailable -= 1;
    freezeUsedOn = today;
  } else {
    currentStreak = 1;
  }

  let freezesResetOn = streak.freezes_reset_on;
  if (today >= freezesResetOn) {
    freezesAvailable = 1;
    freezesResetOn = addDaysUTC(today, FREEZE_REFILL_DAYS);
  }

  return {
    current_streak: currentStreak,
    longest_streak: Math.max(streak.longest_streak, currentStreak),
    last_active_date: today,
    streak_freezes_available: freezesAvailable,
    streak_freeze_used_on: freezeUsedOn,
    freezes_reset_on: freezesResetOn,
  };
}

/**
 * Streaks are tracked for every user from their first session, not just premium accounts, so
 * upgrading later doesn't lose history — only the UI/API gate whether a free user can *see*
 * streak data (docs/OPEN_QUESTIONS.md #5). Call this once per completed session, any game.
 *
 * Day boundaries use UTC until per-user timezone preferences exist (build step 8); see
 * docs/OPEN_QUESTIONS.md #10.
 */
export async function recordPlayForStreak(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<void> {
  const today = todayUTC();

  const { data: streak } = await supabase
    .from("user_streaks")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!streak) {
    // Shouldn't happen (handle_new_user provisions this row), but don't block session recording.
    await supabase
      .from("user_streaks")
      .insert({ user_id: userId, current_streak: 1, longest_streak: 1, last_active_date: today });
    return;
  }

  const update = computeStreakUpdate(streak, today);
  if (!update) return;

  await supabase
    .from("user_streaks")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
}

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * MS_PER_DAY).toISOString();
}

export function addDaysUTC(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromStr: string, toStr: string): number {
  const from = new Date(`${fromStr}T00:00:00Z`).getTime();
  const to = new Date(`${toStr}T00:00:00Z`).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}
