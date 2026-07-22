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
