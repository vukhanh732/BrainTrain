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
