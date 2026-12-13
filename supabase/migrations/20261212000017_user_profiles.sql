-- PelisStart migration 017: Netflix-style profiles per account.
-- - user_profiles: named profiles (avatar, kids flag, optional PIN hash)
-- - profiles (account): subscription_status flag for future premium
-- - user_favorites / user_watch_history: profile_id separates data per profile
-- Existing rows are assigned to a default "Principal" profile per account.

-- ============================================================
-- 1. Account-level extras on profiles
-- ============================================================

alter table public.profiles
  add column if not exists subscription_status text not null default 'free'
    check (subscription_status in ('free', 'premium')),
  add column if not exists subscription_expires_at timestamptz;

create index if not exists idx_profiles_subscription
  on public.profiles (subscription_status);

-- ============================================================
-- 2. user_profiles (per-account viewing profiles)
-- ============================================================

create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  avatar text not null default '🍿' check (length(avatar) <= 16),
  is_kids boolean not null default false,
  pin_hash text not null default '' check (length(pin_hash) <= 128),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_user_profiles_user_name
  on public.user_profiles (user_id, lower(name));

create index if not exists idx_user_profiles_user
  on public.user_profiles (user_id, created_at);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view own profiles" on public.user_profiles;
drop policy if exists "Users can insert own profiles" on public.user_profiles;
drop policy if exists "Users can update own profiles" on public.user_profiles;
drop policy if exists "Users can delete own profiles" on public.user_profiles;

create policy "Users can view own profiles"
  on public.user_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own profiles"
  on public.user_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own profiles"
  on public.user_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own profiles"
  on public.user_profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 3. profile_id on favorites / watch history
-- ============================================================

alter table public.user_favorites
  add column if not exists profile_id uuid references public.user_profiles(id) on delete cascade;

alter table public.user_watch_history
  add column if not exists profile_id uuid references public.user_profiles(id) on delete cascade;

create index if not exists idx_user_favorites_profile
  on public.user_favorites (user_id, profile_id);
create index if not exists idx_user_watch_history_profile
  on public.user_watch_history (user_id, profile_id, last_watched_at desc);

-- A profile_id must belong to the same account (service role bypasses).
create or replace function public.enforce_profile_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.profile_id is not null
     and (select auth.uid()) is not null
     and not exists (
       select 1 from public.user_profiles
       where id = new.profile_id and user_id = (select auth.uid())
     ) then
    raise exception 'profile_id no pertenece a esta cuenta.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_profile_owner() from public, anon, authenticated;

drop trigger if exists trg_favorites_profile_owner on public.user_favorites;
create trigger trg_favorites_profile_owner
  before insert or update on public.user_favorites
  for each row execute function public.enforce_profile_owner();

drop trigger if exists trg_history_profile_owner on public.user_watch_history;
create trigger trg_history_profile_owner
  before insert or update on public.user_watch_history
  for each row execute function public.enforce_profile_owner();

-- ============================================================
-- 4. Default "Principal" profile + backfill existing data
-- ============================================================

insert into public.user_profiles (user_id, name, avatar)
select p.user_id, 'Principal', '🍿'
from public.profiles p
on conflict do nothing;

update public.user_favorites f
set profile_id = up.id
from public.user_profiles up
where f.profile_id is null
  and up.user_id = f.user_id
  and up.name = 'Principal';

update public.user_watch_history h
set profile_id = up.id
from public.user_profiles up
where h.profile_id is null
  and up.user_id = h.user_id
  and up.name = 'Principal';

-- ============================================================
-- 5. New signups also get a default profile
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_username text;
begin
  v_username := nullif(
    regexp_replace(lower(trim(coalesce(new.raw_user_meta_data ->> 'username', ''))), '[^a-z0-9._-]', '', 'g'),
    ''
  );
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    v_username,
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Cinéfilo'
  );

  insert into public.profiles (user_id, email, username, display_name)
  values (
    new.id,
    left(coalesce(new.email, ''), 200),
    left(v_username, 32),
    left(v_name, 80)
  )
  on conflict (user_id) do update
    set email = case when length(excluded.email) > 0 then excluded.email else public.profiles.email end,
        username = coalesce(excluded.username, public.profiles.username),
        display_name = case when length(excluded.display_name) > 0 then excluded.display_name else public.profiles.display_name end,
        updated_at = now();

  insert into public.user_profiles (user_id, name, avatar)
  values (new.id, 'Principal', '🍿')
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
