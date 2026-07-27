/**
 * Per-game customization choices (round duration, lives, pace) are remembered across visits via
 * localStorage rather than a DB column — there's no fairness/anti-cheat reason to enforce these
 * server-side (Brain Elo only ever depends on accuracy + difficulty tier, never on round duration
 * or lives), so a client-only preference is the simplest thing that actually works. Always read
 * after mount (never during SSR/initial render) to avoid a hydration mismatch between the
 * server's default-value render and the client's stored-value render.
 */
export function loadPersistedNumber(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  const parsed = raw === null ? NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function savePersistedNumber(key: string, value: number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, String(value));
}
