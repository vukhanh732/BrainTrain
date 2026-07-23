-- Every account now must pick a unique username (display_name) right after signup — the
-- leaderboard shows this name, so two players silently sharing one would be ambiguous. The
-- partial index (display_name is not null) means accounts that haven't finished onboarding yet
-- (display_name still null) never collide with each other.

create unique index if not exists user_profiles_display_name_unique_idx
  on public.user_profiles (lower(display_name))
  where display_name is not null;
