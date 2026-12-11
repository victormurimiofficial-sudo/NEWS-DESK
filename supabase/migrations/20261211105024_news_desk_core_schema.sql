create extension if not exists pgcrypto;
create schema if not exists private;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_path text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create or replace function private.is_admin()
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from private.user_roles r
    where r.user_id = (select auth.uid()) and r.role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email,''),'@',1)))
  on conflict (id) do nothing;
  insert into private.user_roles (user_id, role)
  values (new.id, case when lower(coalesce(new.email,'')) = 'victormurimiofficial@gmail.com' then 'admin' else 'user' end)
  on conflict (user_id) do update set role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_newsdesk on auth.users;
create trigger on_auth_user_created_newsdesk after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light','dark','system')),
  compact_mode boolean not null default false,
  default_chart_count integer not null default 4 check (default_chart_count in (1,2,4,6)),
  default_watchlist text not null default 'Main',
  alerts_enabled boolean not null default true,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, name)
);

create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.watchlists(id) on delete cascade,
  symbol text not null,
  display_name text,
  asset_class text not null default 'other',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(watchlist_id, symbol)
);

create table if not exists public.trade_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  direction text not null check (direction in ('long','short')),
  entry numeric(24,10),
  stop_loss numeric(24,10),
  take_profit numeric(24,10),
  risk_percent numeric(8,4) check (risk_percent is null or (risk_percent > 0 and risk_percent <= 100)),
  account_size numeric(20,2),
  thesis text,
  status text not null default 'draft' check (status in ('draft','planned','active','closed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text,
  alert_type text not null default 'price',
  condition jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscription_plans (
  id text primary key,
  name text not null,
  price_usdt numeric(12,2) not null check (price_usdt >= 0),
  duration_days integer,
  description text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.subscription_plans (id,name,price_usdt,duration_days,description,sort_order)
values
 ('starter-14','Starter',39,14,'14 days of NEWS DESK access',1),
 ('monthly-30','Monthly',69,30,'30 days of NEWS DESK access',2),
 ('two-months-60','Two months',120,60,'60 days of NEWS DESK access',3)
on conflict (id) do update set name=excluded.name, price_usdt=excluded.price_usdt, duration_days=excluded.duration_days, description=excluded.description, sort_order=excluded.sort_order;

create table if not exists public.payment_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.subscription_plans(id),
  amount_usdt numeric(12,2) not null,
  network text not null default 'TRON',
  token_contract text,
  receiving_address text not null,
  transaction_hash text unique,
  status text not null default 'pending' check (status in ('pending','submitted','confirmed','expired','rejected')),
  expires_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.subscription_plans(id),
  invoice_id uuid references public.payment_invoices(id),
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.market_news (
  id uuid primary key default gen_random_uuid(),
  provider_id text unique,
  symbol text,
  symbols text[] not null default '{}',
  asset_class text,
  headline text not null,
  summary text,
  source text,
  source_url text,
  published_at timestamptz not null,
  importance text not null default 'normal' check (importance in ('low','normal','high','breaking')),
  country text,
  created_at timestamptz not null default now()
);

create index if not exists watchlists_user_idx on public.watchlists(user_id);
create index if not exists watchlist_items_list_idx on public.watchlist_items(watchlist_id, sort_order);
create index if not exists trade_plans_user_created_idx on public.trade_plans(user_id, created_at desc);
create index if not exists alerts_user_enabled_idx on public.alerts(user_id, enabled);
create index if not exists invoices_user_created_idx on public.payment_invoices(user_id, created_at desc);
create index if not exists subscriptions_user_status_idx on public.subscriptions(user_id, status);
create index if not exists market_news_published_idx on public.market_news(published_at desc);
create index if not exists market_news_symbols_idx on public.market_news using gin(symbols);

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.watchlists enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.trade_plans enable row level security;
alter table public.alerts enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.payment_invoices enable row level security;
alter table public.subscriptions enable row level security;
alter table public.market_news enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.is_admin()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "settings_owner_all" on public.user_settings for all to authenticated using (user_id = (select auth.uid()) or (select private.is_admin())) with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "watchlists_owner_all" on public.watchlists for all to authenticated using (user_id = (select auth.uid()) or (select private.is_admin())) with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "watchlist_items_owner_all" on public.watchlist_items for all to authenticated using (exists (select 1 from public.watchlists w where w.id = watchlist_id and (w.user_id = (select auth.uid()) or (select private.is_admin())))) with check (exists (select 1 from public.watchlists w where w.id = watchlist_id and (w.user_id = (select auth.uid()) or (select private.is_admin()))));
create policy "trade_plans_owner_all" on public.trade_plans for all to authenticated using (user_id = (select auth.uid()) or (select private.is_admin())) with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "alerts_owner_all" on public.alerts for all to authenticated using (user_id = (select auth.uid()) or (select private.is_admin())) with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "plans_read_active" on public.subscription_plans for select to anon, authenticated using (active = true or (select private.is_admin()));
create policy "invoices_owner_read" on public.payment_invoices for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "subscriptions_owner_read" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "market_news_read_authenticated" on public.market_news for select to authenticated using (true);

create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
create trigger settings_updated_at before update on public.user_settings for each row execute procedure public.set_updated_at();
create trigger trade_plans_updated_at before update on public.trade_plans for each row execute procedure public.set_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "avatar_public_read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatar_owner_insert" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar_owner_update" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar_owner_delete" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
