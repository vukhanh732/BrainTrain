/**
 * "Brain Elo" is a real, persistent, grind-based rank — deliberately separate from Brain Score
 * (scoring.ts), which is just a 0-1000 snapshot of your current per-game skill averages and can
 * swing up or down freely session to session. Elo only ever moves by a small delta each session
 * (see eloDeltaForSession) and gets harder to gain the higher it climbs, the same way LoL LP
 * gains shrink as you approach higher tiers — so this never gets stored back into
 * `user_profiles.brain_score`; it lives in its own `brain_elo` column (see
 * supabase/migrations/0009_brain_elo.sql) and only ever changes by that delta.
 */
import { MAX_DIFFICULTY_LEVEL, MIN_DIFFICULTY_LEVEL } from "@/lib/scoring";

export interface EloTier {
  id: string;
  label: string;
  colorVar: string;
  minScore: number;
}

/** Tier gaps grow the higher you climb (100 points to clear Iron, 1000+ to clear Grandmaster) —
 * that growing gap, combined with eloDeltaForSession's shrinking gains at high tiers, is what
 * makes the top of the ladder a real grind instead of a formality. Iron through Diamond (the
 * bottom 7) are further split into 4 divisions each (IV lowest to I highest, LoL's convention);
 * Master and up are divisionless and ranked by raw Elo alone, also matching LoL. */
export const ELO_TIERS: EloTier[] = [
  { id: "iron", label: "Iron", colorVar: "var(--color-tier-iron)", minScore: 0 },
  { id: "bronze", label: "Bronze", colorVar: "var(--color-tier-bronze)", minScore: 100 },
  { id: "silver", label: "Silver", colorVar: "var(--color-tier-silver)", minScore: 250 },
  { id: "gold", label: "Gold", colorVar: "var(--color-tier-gold)", minScore: 450 },
  { id: "platinum", label: "Platinum", colorVar: "var(--color-tier-platinum)", minScore: 700 },
  { id: "emerald", label: "Emerald", colorVar: "var(--color-tier-emerald)", minScore: 1000 },
  { id: "diamond", label: "Diamond", colorVar: "var(--color-tier-diamond)", minScore: 1400 },
  { id: "master", label: "Master", colorVar: "var(--color-tier-master)", minScore: 1900 },
  { id: "grandmaster", label: "Grandmaster", colorVar: "var(--color-tier-grandmaster)", minScore: 2600 },
  // Challenger reuses the existing premium gold gradient rather than a new flat color — it's
  // already the app's established "top tier / shiny" motif (Pro badge, new-personal-best star).
  { id: "challenger", label: "Challenger", colorVar: "var(--color-premium-from)", minScore: 3600 },
];

const DIVISIONLESS_FROM_INDEX = 7; // Master, Grandmaster, Challenger
const DIVISIONS = ["IV", "III", "II", "I"] as const; // ascending: IV is the tier's entry division

export interface EloRank {
  tier: EloTier;
  division: string | null;
  displayName: string;
  /** 0-1 progress through the current division (or through the tier, once divisionless). */
  progress: number;
  /** Points still needed to reach the next division/tier; null once there's no next tier. */
  pointsToNext: number | null;
  score: number;
}

export function getEloRank(elo: number): EloRank {
  const clamped = Math.max(0, Math.round(elo));
  const tierIndex = tierIndexForScore(clamped);
  const tier = ELO_TIERS[tierIndex];
  const nextTier = ELO_TIERS[tierIndex + 1];

  if (tierIndex >= DIVISIONLESS_FROM_INDEX) {
    return {
      tier,
      division: null,
      displayName: tier.label,
      progress: nextTier ? (clamped - tier.minScore) / (nextTier.minScore - tier.minScore) : 1,
      pointsToNext: nextTier ? nextTier.minScore - clamped : null,
      score: clamped,
    };
  }

  const tierWidth = nextTier.minScore - tier.minScore;
  const withinTier = clamped - tier.minScore;
  const divisionWidth = tierWidth / DIVISIONS.length;
  const divisionIndex = Math.min(DIVISIONS.length - 1, Math.floor(withinTier / divisionWidth));
  const division = DIVISIONS[divisionIndex];
  const withinDivision = withinTier - divisionIndex * divisionWidth;

  return {
    tier,
    division,
    displayName: `${tier.label} ${division}`,
    progress: withinDivision / divisionWidth,
    pointsToNext: Math.round(divisionWidth - withinDivision),
    score: clamped,
  };
}

function tierIndexForScore(score: number): number {
  for (let i = ELO_TIERS.length - 1; i >= 0; i--) {
    if (score >= ELO_TIERS[i].minScore) return i;
  }
  return 0;
}

/** A perfect session at Iron earns this many Elo points; every higher tier shrinks the gain via
 * TIER_DIMINISH_RATE, so the same "perfect game" is worth much less near the top — the real
 * mechanism behind "the higher the rank, the harder it is to climb." */
export const BASE_ELO_GAIN = 24;
/** Below this accuracy, a session costs Elo instead of earning it — ranked has to have real
 * stakes, not just a one-way meter. */
export const PASS_THRESHOLD = 0.4;
export const TIER_DIMINISH_RATE = 0.4;
export const MAX_SESSION_LOSS = 12;

/** Difficulty is a separate stakes multiplier from accuracy, not folded into it — a flawless Warm
 * Up run should never out-earn a solid Expert run. Picking a harder tier raises both the gain on
 * a good session and the loss on a bad one, like choosing higher stakes at the table. */
const MIN_DIFFICULTY_MULTIPLIER = 0.5;
const MAX_DIFFICULTY_MULTIPLIER = 1.8;

function difficultyMultiplier(difficultyLevel: number): number {
  const clamped = Math.max(MIN_DIFFICULTY_LEVEL, Math.min(MAX_DIFFICULTY_LEVEL, difficultyLevel));
  const t = (clamped - MIN_DIFFICULTY_LEVEL) / (MAX_DIFFICULTY_LEVEL - MIN_DIFFICULTY_LEVEL);
  return MIN_DIFFICULTY_MULTIPLIER + (MAX_DIFFICULTY_MULTIPLIER - MIN_DIFFICULTY_MULTIPLIER) * t;
}

/**
 * Elo only ever moves by this session-to-session delta — it is never recomputed from scratch the
 * way Brain Score is, which is what makes it a real accumulated rank instead of a live snapshot.
 * `accuracy` (0-1) decides whether the session gains or loses Elo at all; `difficultyLevel` (1-5,
 * the tier actually played) scales how much by; `currentElo` is the Elo the player is climbing
 * from, so the diminishing-returns tier lookup reflects where they actually are on the ladder.
 */
export function eloDeltaForSession(accuracy: number, difficultyLevel: number, currentElo: number): number {
  const performance = clamp01(accuracy);
  const tierIndex = tierIndexForScore(Math.max(0, currentElo));
  const diminish = 1 / (1 + tierIndex * TIER_DIMINISH_RATE);
  const stakes = difficultyMultiplier(difficultyLevel);

  if (performance < PASS_THRESHOLD) {
    const lossFactor = (PASS_THRESHOLD - performance) / PASS_THRESHOLD;
    return -Math.round(MAX_SESSION_LOSS * lossFactor * stakes);
  }

  const aboveThreshold = (performance - PASS_THRESHOLD) / (1 - PASS_THRESHOLD);
  const gain = Math.round(BASE_ELO_GAIN * diminish * aboveThreshold * stakes);
  return Math.max(1, gain);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
