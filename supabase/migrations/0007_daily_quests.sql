-- Daily Challenge (premium-gated feature; templates/quests themselves are small shared reference
-- data, not sensitive, so they're world-readable to any authenticated user).

create table if not exists public.daily_quest_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  objective_type text not null check (
    objective_type in ('personal_best', 'accuracy_threshold', 'score_threshold', 'category_count')
  ),
  target_game text check (
    target_game in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go')
  ),
  target_value numeric not null,
  created_at timestamptz not null default now()
);

alter table public.daily_quest_templates enable row level security;

create policy "daily_quest_templates are readable by any authenticated user"
  on public.daily_quest_templates for select
  to authenticated
  using (true);

-- daily_quests: the single quest template selected for a given date, same for every user.
-- Written only by the scheduled picker job (service role) — no insert/update policy for users.

create table if not exists public.daily_quests (
  date date primary key,
  quest_template_id uuid not null references public.daily_quest_templates (id)
);

alter table public.daily_quests enable row level security;

create policy "daily_quests are readable by any authenticated user"
  on public.daily_quests for select
  to authenticated
  using (true);

-- user_daily_quest_progress: per-user progress toward that day's quest.

create table if not exists public.user_daily_quest_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  progress_value numeric not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  primary key (user_id, date)
);

alter table public.user_daily_quest_progress enable row level security;

create policy "user_daily_quest_progress is readable by owner"
  on public.user_daily_quest_progress for select
  using (auth.uid() = user_id);

create policy "user_daily_quest_progress is upsertable by owner"
  on public.user_daily_quest_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
