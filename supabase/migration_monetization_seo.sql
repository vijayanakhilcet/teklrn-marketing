-- Teklrn Social: monetization, programmatic distribution, referrals & embeds
-- Run after supabase/schema.sql and supabase/migration_add_messages.sql in the
-- Supabase SQL editor. All statements are idempotent (IF NOT EXISTS / DO blocks).
--
-- Required env (server only):
--   STRIPE_SECRET_KEY, STRIPE_PRICE_PRO_MONTHLY, STRIPE_WEBHOOK_SECRET,
--   STRIPE_CONNECT_* (optional for tips/payouts), CRON_SECRET,
--   INDEXNOW_API_KEY (optional), X_BEARER_TOKEN, BLUESKY_DID/APP_PASSWORD,
--   MASTODON_BASE_URL/ACCESS_TOKEN, DISCORD_WEBHOOK_URL, SLACK_WEBHOOK_URL,
--   GOOGLE_SERVICE_ACCOUNT_JSON (optional, for Google Indexing API)

-- 1. profiles: attribution, Pro entitlement override, theme, verified badge
alter table public.profiles
  add column if not exists referred_by uuid references public.profiles(id) on delete set null,
  add column if not exists pro_until timestamptz,
  add column if not exists theme text not null default 'dark',
  add column if not exists verified boolean not null default false;

-- 2. subscriptions: server-owned entitlement state (written by webhooks/service role)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'stripe',
  customer_id text,
  subscription_id text,
  plan text not null default 'pro' check (plan in ('pro', 'pro_trial', 'team', 'enterprise')),
  status text not null default 'incomplete' check (status in ('incomplete','active','trialing','past_due','canceled','unpaid')),
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists subscriptions_stripe_sub_idx
  on public.subscriptions (subscription_id) where subscription_id is not null;
create index if not exists subscriptions_user_idx on public.subscriptions (user_id, created_at desc);

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions read own" on public.subscriptions;
create policy "subscriptions read own"
  on public.subscriptions for select
  using (auth.uid() = user_id);

-- No client insert/update/delete policies: only the service role (webhooks) writes.

-- 3. synced_posts: idempotency ledger for the syndication worker
create table if not exists public.synced_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  platform text not null check (platform in ('x','bluesky','mastodon','discord','slack')),
  external_id text,
  synced_at timestamptz not null default now(),
  primary key (post_id, platform)
);
alter table public.synced_posts enable row level security;

-- 4. referral_redemptions: one bonus per referred user, tied to the referrer
create table if not exists public.referral_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  first_action_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id)
);
alter table public.referral_redemptions enable row level security;

drop policy if exists "referral_redemptions read own" on public.referral_redemptions;
create policy "referral_redemptions read own"
  on public.referral_redemptions for select
  using (auth.uid() = user_id);

-- 5. sponsorships: self-serve promoted posts (non-Pro feed injection)
create table if not exists public.sponsorships (
  id uuid primary key default gen_random_uuid(),
  sponsor_name text not null,
  sponsor_handle text,
  sponsor_url text not null,
  cta text not null default 'Learn more',
  body text not null,
  image_url text,
  target_topics text[] not null default '{}',
  budget_cents integer not null default 0 check (budget_cents >= 0),
  daily_rate_cents integer check (daily_rate_cents is null or daily_rate_cents >= 0),
  start_at timestamptz not null default now(),
  end_at timestamptz,
  status text not null default 'active' check (status in ('active','paused','ended')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sponsorships_active_idx
  on public.sponsorships (status, start_at, end_at);

alter table public.sponsorships enable row level security;

drop policy if exists "sponsorships read active" on public.sponsorships;
create policy "sponsorships read active"
  on public.sponsorships for select
  using (
    status = 'active'
    and start_at <= now()
    and (end_at is null or end_at > now())
  );

-- No client insert/update policies: checkout webhooks/admin use the service role.

-- 6. tips: creator tipping ledger (platform fee kept server-side)
create table if not exists public.tips (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete set null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  buyer_id uuid references public.profiles(id) on delete set null,
  amount_cents integer not null check (amount_cents > 0),
  platform_fee_cents integer not null default 0 check (platform_fee_cents >= 0),
  provider text not null default 'stripe',
  provider_ref text,
  status text not null default 'pending' check (status in ('pending','succeeded','canceled','refunded')),
  created_at timestamptz not null default now()
);
create index if not exists tips_creator_idx on public.tips (creator_id, created_at desc);

alter table public.tips enable row level security;

drop policy if exists "tips read own" on public.tips;
create policy "tips read own"
  on public.tips for select
  using (auth.uid() = buyer_id or auth.uid() = creator_id);

-- 7. conversion_events: cross-sell / affiliate / analytics impressions + clicks
create table if not exists public.conversion_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  type text not null check (type in ('impression','click','cross_sell_click','affiliate_click','tip','upgrade')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists conversion_events_post_idx on public.conversion_events (post_id, created_at desc);
create index if not exists conversion_events_type_idx on public.conversion_events (type, created_at desc);

alter table public.conversion_events enable row level security;

-- 8. posts: paid-thread paywall (metadata only; body remains public for preview)
alter table public.posts
  add column if not exists is_paid boolean not null default false,
  add column if not exists price_cents integer check (price_cents is null or price_cents >= 0),
  add column if not exists paid_until timestamptz;

-- 8b. post_unlocks: one row per buyer who unlocked a paid post (written by webhook)
create table if not exists public.post_unlocks (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_unlocks enable row level security;

drop policy if exists "post_unlocks read own" on public.post_unlocks;
create policy "post_unlocks read own"
  on public.post_unlocks for select
  using (auth.uid() = user_id);

-- 9. Updated-at helper for sponsorships (reuses the same pattern as messages)
create or replace function public.touch_sponsorships_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists sponsorships_touch_updated on public.sponsorships;
create trigger sponsorships_touch_updated
  before update on public.sponsorships
  for each row execute function public.touch_sponsorships_updated_at();