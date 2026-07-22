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
