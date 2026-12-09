-- AI Logo Maker schema for GetYourThumbnail (Supabase Postgres + Private Storage)
-- Safe to run once in Supabase SQL Editor when NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured.

create table if not exists public.logo_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  free_preview_credits integer not null default 1 check (free_preview_credits >= 0),
  paid_credits integer not null default 0 check (paid_credits >= 0),
  active_package text not null default 'free' check (active_package in ('free', 'starter', 'creator', 'business_pro')),
  updated_at timestamptz not null default now()
);

create table if not exists public.logo_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_id text not null check (package_id in ('starter', 'creator', 'business_pro')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'USD' check (currency in ('USD', 'INR')),
  credits_granted integer not null check (credits_granted > 0),
  provider text not null default 'stripe' check (provider in ('stripe', 'fampay_upi')),
  provider_checkout_session_id text unique,
  provider_transaction_id text unique,
  status text not null check (status in ('pending', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table if not exists public.logo_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_id text not null check (package_id in ('free', 'starter', 'creator', 'business_pro')),
  brand_name text not null,
  industry text not null,
  style text not null,
  background text not null,
  storage_path text not null,
  width integer not null,
  height integer not null,
  downloadable boolean not null default false,
  commercial_use boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.logo_wallets enable row level security;
alter table public.logo_transactions enable row level security;
alter table public.logo_assets enable row level security;

create policy "Users view own wallet" on public.logo_wallets
  for select using (auth.uid() = user_id);

create policy "Users view own transactions" on public.logo_transactions
  for select using (auth.uid() = user_id);

create policy "Users view own assets" on public.logo_assets
  for select using (auth.uid() = user_id);

-- Atomic credit deduction (server service role only)
create or replace function public.deduct_logo_credit(p_user_id uuid, p_use_paid boolean)
returns table(remaining_free integer, remaining_paid integer, active_pkg text)
language plpgsql
security definer
as $$
begin
  insert into public.logo_wallets (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  if p_use_paid then
    update public.logo_wallets
    set paid_credits = paid_credits - 1, updated_at = now()
    where user_id = p_user_id and paid_credits >= 1
    returning free_preview_credits, paid_credits, active_package
    into remaining_free, remaining_paid, active_pkg;
  else
    update public.logo_wallets
    set free_preview_credits = free_preview_credits - 1, updated_at = now()
    where user_id = p_user_id and free_preview_credits >= 1
    returning free_preview_credits, paid_credits, active_package
    into remaining_free, remaining_paid, active_pkg;
  end if;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  return next;
end;
$$;

-- Refund credit when upstream AI generation fails
create or replace function public.refund_logo_credit(p_user_id uuid, p_refund_paid boolean)
returns void
language plpgsql
security definer
as $$
begin
  if p_refund_paid then
    update public.logo_wallets
    set paid_credits = paid_credits + 1, updated_at = now()
    where user_id = p_user_id;
  else
    update public.logo_wallets
    set free_preview_credits = free_preview_credits + 1, updated_at = now()
    where user_id = p_user_id;
  end if;
end;
$$;

-- Idempotent payment confirmation + credit allocation
create or replace function public.grant_logo_credits_for_payment(
  p_user_id uuid,
  p_package_id text,
  p_amount_cents integer,
  p_credits integer,
  p_checkout_session_id text,
  p_provider_tx_id text
)
returns table(granted boolean, duplicate boolean, new_paid_credits integer)
language plpgsql
security definer
as $$
declare
  v_existing_status text;
begin
  select status into v_existing_status
  from public.logo_transactions
  where provider_transaction_id = p_provider_tx_id
     or provider_checkout_session_id = p_checkout_session_id
  limit 1;

  if v_existing_status = 'paid' then
    select paid_credits into new_paid_credits from public.logo_wallets where user_id = p_user_id;
    granted := false;
    duplicate := true;
    return next;
    return;
  end if;

  insert into public.logo_transactions (
    user_id, package_id, amount_cents, currency, credits_granted,
    provider, provider_checkout_session_id, provider_transaction_id, status, confirmed_at
  ) values (
    p_user_id, p_package_id, p_amount_cents, 'USD', p_credits,
    'stripe', p_checkout_session_id, p_provider_tx_id, 'paid', now()
  )
  on conflict (provider_checkout_session_id) do update
    set status = 'paid',
        provider_transaction_id = excluded.provider_transaction_id,
        confirmed_at = now()
    where public.logo_transactions.status <> 'paid'
      and public.logo_transactions.provider = 'stripe';

  insert into public.logo_wallets (user_id, paid_credits, active_package)
  values (p_user_id, p_credits, p_package_id)
  on conflict (user_id) do update
    set paid_credits = public.logo_wallets.paid_credits + p_credits,
        active_package = p_package_id,
        updated_at = now();

  select paid_credits into new_paid_credits from public.logo_wallets where user_id = p_user_id;
  granted := true;
  duplicate := false;
  return next;
end;
$$;

-- Private storage bucket (no public reads)
insert into storage.buckets (id, name, public)
values ('logo-assets', 'logo-assets', false)
on conflict (id) do nothing;
