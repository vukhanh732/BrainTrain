-- user_streaks: premium-only feature, but tracked for every user from their first session so
-- streak continuity isn't lost if they upgrade later (see docs/OPEN_QUESTIONS.md #5). Only
-- premium accounts are shown this data in the UI/API.
--
-- freezes_reset_on tracks the next date streak_freezes_available refills to 1 (weekly, see
-- docs/OPEN_QUESTIONS.md #5 for the exact refill assumption).

create table if not exists public.user_streaks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_active_date date,
  streak_freezes_available integer not null default 1,
  streak_freeze_used_on date,
  freezes_reset_on date not null default (current_date + interval '7 days')::date,
  updated_at timestamptz not null default now()
);

alter table public.user_streaks enable row level security;

create policy "user_streaks are readable by owner"
  on public.user_streaks for select
  using (auth.uid() = user_id);

create policy "user_streaks are upsertable by owner"
  on public.user_streaks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
