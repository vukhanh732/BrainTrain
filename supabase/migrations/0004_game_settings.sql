-- game_settings: premium-only per-game customization (operation/content-type/difficulty tier/
-- round length etc). The table has no premium check itself — gating happens in the API/server
-- action layer (getSubscriptionStatus) — but only an authenticated owner can ever read/write
-- their own row regardless of plan.

create table if not exists public.game_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go')
  ),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

alter table public.game_settings enable row level security;

create policy "game_settings are readable by owner"
  on public.game_settings for select
  using (auth.uid() = user_id);

create policy "game_settings are upsertable by owner"
  on public.game_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
