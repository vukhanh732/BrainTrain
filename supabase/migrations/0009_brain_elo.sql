-- brain_elo: a separate, persistent, grind-based rank distinct from brain_score.
-- brain_score is a live 0-1000 snapshot of current per-game skill (recomputed from scratch every
-- session, can rise or fall freely). brain_elo only ever moves by a small session-to-session
-- delta (src/lib/elo.ts eloDeltaForSession) that shrinks the higher it climbs — the same
-- diminishing-LP-gains mechanic League of Legends uses to make high ranks a real grind. Storing
-- it separately means brain_score's meaning (and every existing query/formula built on it)
-- doesn't change.

alter table public.user_profiles
  add column if not exists brain_elo integer not null default 0;
