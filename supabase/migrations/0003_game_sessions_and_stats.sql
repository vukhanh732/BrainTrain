-- game_sessions: append-only log of every round played, across all 5 games, free or premium.
-- This is the source of truth that user_stats, brain_score, streaks, and insights all derive from.

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go')
  ),
  score integer not null,
  accuracy numeric,
  duration_ms integer not null,
  difficulty_level integer not null,
  settings_used jsonb not null default '{}'::jsonb,
  played_at timestamptz not null default now()
);

create index if not exists game_sessions_user_game_played_idx
  on public.game_sessions (user_id, game_id, played_at desc);

alter table public.game_sessions enable row level security;

create policy "game_sessions are readable by owner"
  on public.game_sessions for select
  using (auth.uid() = user_id);

create policy "game_sessions are insertable by owner"
  on public.game_sessions for insert
  with check (auth.uid() = user_id);

-- user_stats: rolling per-game best score + current adaptive difficulty level. One row per
-- (user, game), upserted after every session so the next round starts at the right difficulty.

create table if not exists public.user_stats (
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go')
  ),
  best_score integer not null default 0,
  last_score integer,
  difficulty_level integer not null default 1,
  -- Accuracy of the most recent session for this game (0-1). Feeds the Brain Score normalization
  -- (see src/lib/scoring.ts) without re-querying game_sessions on every dashboard load.
  last_accuracy numeric,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

alter table public.user_stats enable row level security;

create policy "user_stats are readable by owner"
  on public.user_stats for select
  using (auth.uid() = user_id);

create policy "user_stats are upsertable by owner"
  on public.user_stats for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
