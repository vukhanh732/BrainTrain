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
