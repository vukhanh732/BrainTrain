-- Generated convenience file: concatenation of supabase/migrations/0001..0010 in order, for
-- pasting into the Supabase Dashboard SQL Editor in one go on a FRESH project. NOT authoritative,
-- and NOT safe to re-run against a project that already has 0001-0008 applied (the `create
-- policy` statements aren't idempotent and will error on a duplicate name) — if you already ran
-- migrations up through 0008, just run 0009_brain_elo.sql and 0010_username_unique.sql directly
-- instead of this whole bundle. Regenerate this file (`cat supabase/migrations/*.sql >
-- docs/manual-migration-bundle.sql`, then restore this header) before reusing it, if the
-- individual migrations under supabase/migrations/ change.

-- user_profiles: public-facing profile data, one row per auth user.
-- brain_score is denormalized here so the leaderboard can query/sort without joining/aggregating
-- game_sessions on every request; it is recomputed by application code after each session.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  show_on_leaderboard boolean not null default false,
  brain_score numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

-- Anyone can read a profile if the owner opted into the leaderboard, or if it's their own profile.
create policy "user_profiles are readable by owner or when leaderboard-opted-in"
  on public.user_profiles for select
  using (show_on_leaderboard or auth.uid() = user_id);

create policy "user_profiles are editable by owner"
  on public.user_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_profiles are insertable by owner"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);
-- subscriptions: mirrors Stripe subscription state so premium-gating checks never call the
-- Stripe API on the request path. Only ever written by the Stripe webhook handler using the
-- service role key (bypasses RLS) — no insert/update policy is defined for regular users.

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text check (status in ('active', 'trialing', 'past_due', 'canceled')),
  plan text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "subscriptions are readable by owner"
  on public.subscriptions for select
  using (auth.uid() = user_id);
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
-- user_notification_settings: premium-only email reminder preferences. unsubscribe_token backs
-- the token-based, no-login-required unsubscribe link sent in every reminder email.

create table if not exists public.user_notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_reminders_enabled boolean not null default false,
  reminder_time time,
  timezone text not null default 'UTC',
  unsubscribe_token uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now()
);

create unique index if not exists user_notification_settings_unsubscribe_token_idx
  on public.user_notification_settings (unsubscribe_token);

alter table public.user_notification_settings enable row level security;

create policy "user_notification_settings are readable by owner"
  on public.user_notification_settings for select
  using (auth.uid() = user_id);

create policy "user_notification_settings are upsertable by owner"
  on public.user_notification_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Deliberately no public select policy: the unsubscribe route handler uses the service-role
-- admin client (bypasses RLS) to look up a row by unsubscribe_token without requiring login.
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
-- On every new auth.users signup (email or Google OAuth), provision the rows every user needs
-- regardless of plan: a public profile (default: not on leaderboard, no display name yet) and a
-- streak row (see 0005 for why streaks are tracked from day one, not just for premium accounts).
-- Runs as security definer so it can insert into public tables despite the new user having no
-- session/JWT yet at insert time.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_streaks (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
-- brain_elo: a separate, persistent, grind-based rank distinct from brain_score.
-- brain_score is a live 0-1000 snapshot of current per-game skill (recomputed from scratch every
-- session, can rise or fall freely). brain_elo only ever moves by a small session-to-session
-- delta (src/lib/elo.ts eloDeltaForSession) that shrinks the higher it climbs — the same
-- diminishing-LP-gains mechanic League of Legends uses to make high ranks a real grind. Storing
-- it separately means brain_score's meaning (and every existing query/formula built on it)
-- doesn't change.

alter table public.user_profiles
  add column if not exists brain_elo integer not null default 0;
-- Every account now must pick a unique username (display_name) right after signup — the
-- leaderboard shows this name, so two players silently sharing one would be ambiguous. The
-- partial index (display_name is not null) means accounts that haven't finished onboarding yet
-- (display_name still null) never collide with each other.

create unique index if not exists user_profiles_display_name_unique_idx
  on public.user_profiles (lower(display_name))
  where display_name is not null;
