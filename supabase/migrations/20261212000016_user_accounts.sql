-- PelisStart migration 016: user accounts (email+password), per-user favorites,
-- watch history/progress and user_id attribution on stats events.
-- Compatible with the stats-only schema (007+) and device sync (013-015).
-- Guests keep using session_id/device sync; logged-in users get account sync.

-- ============================================================
-- 1. profiles
-- ============================================================

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  username text,
  display_name text not null default '',
  preferred_provider text not null default '',
  preferred_lang text not null default 'latino',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username))
  where username is not null and length(trim(username)) > 0;

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can delete own profile" on public.profiles;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 2. user_favorites
-- ============================================================

create table if not exists public.user_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id text not null check (length(trim(media_id)) between 1 and 64),
  media_type text not null default 'movie' check (media_type in ('movie', 'serial')),
  title text not null default '',
  poster text not null default '',
  backdrop text not null default '',
  year text not null default '',
  rating text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, media_id)
);

create index if not exists idx_user_favorites_user_created
  on public.user_favorites (user_id, created_at desc);

alter table public.user_favorites enable row level security;

drop policy if exists "Users can view own favorites" on public.user_favorites;
drop policy if exists "Users can insert own favorites" on public.user_favorites;
drop policy if exists "Users can update own favorites" on public.user_favorites;
drop policy if exists "Users can delete own favorites" on public.user_favorites;

create policy "Users can view own favorites"
  on public.user_favorites for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own favorites"
  on public.user_favorites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own favorites"
  on public.user_favorites for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own favorites"
  on public.user_favorites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 3. user_watch_history (continue watching + episode progress)
-- ============================================================

create table if not exists public.user_watch_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id text not null check (length(trim(media_id)) between 1 and 64),
  media_type text not null default 'movie' check (media_type in ('movie', 'serial')),
  title text not null default '',
  poster text not null default '',
  backdrop text not null default '',
  year text not null default '',
  rating text not null default '',
  duration text not null default '',
  last_season integer not null default 1 check (last_season >= 1),
  last_episode integer not null default 1 check (last_episode >= 1),
  watched_episodes jsonb not null default '[]'::jsonb,
  progress_seconds integer not null default 0 check (progress_seconds >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  play_count integer not null default 1 check (play_count >= 1),
  media_data jsonb not null default '{}'::jsonb,
  last_watched_at timestamptz not null default now(),
  primary key (user_id, media_id)
);

create index if not exists idx_user_watch_history_user_recent
  on public.user_watch_history (user_id, last_watched_at desc);

alter table public.user_watch_history enable row level security;

drop policy if exists "Users can view own watch history" on public.user_watch_history;
drop policy if exists "Users can insert own watch history" on public.user_watch_history;
drop policy if exists "Users can update own watch history" on public.user_watch_history;
drop policy if exists "Users can delete own watch history" on public.user_watch_history;

create policy "Users can view own watch history"
  on public.user_watch_history for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own watch history"
  on public.user_watch_history for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own watch history"
  on public.user_watch_history for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own watch history"
  on public.user_watch_history for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 4. user_id attribution on stats events (nullable; guests stay anonymous)
-- ============================================================

alter table public.web_events
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.media_play_events
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists idx_web_events_user_id
  on public.web_events (user_id);
create index if not exists idx_media_play_events_user_id
  on public.media_play_events (user_id);

-- Recreate INSERT policies so authenticated users can attach their own user_id.
-- Anonymous inserts must keep user_id null (auth.uid() is null for anon).

drop policy if exists "Anyone can record web events" on public.web_events;
drop policy if exists "Anyone can record web events" on public.web_events;
create policy "Anyone can record web events"
  on public.web_events for insert
  to anon, authenticated
  with check (
    length(trim(session_id)) between 1 and 64
    and event_type in (
      'page_view', 'search', 'media_view', 'provider_select', 'play', 'section_view',
      'advent_open', 'advent_reset',
      'search_empty', 'play_heartbeat', 'provider_error', 'provider_use', 'card_click'
    )
    and (user_id is null or user_id = (select auth.uid()))
  );

drop policy if exists "Anyone can record a play event" on public.media_play_events;
drop policy if exists "Anyone can record a play event" on public.media_play_events;
create policy "Anyone can record a play event"
  on public.media_play_events for insert
  to anon, authenticated
  with check (
    length(trim(media_id)) between 1 and 64
    and length(trim(title)) between 1 and 240
    and media_type in ('movie', 'serial')
    and length(coalesce(provider, '')) <= 64
    and (user_id is null or user_id = (select auth.uid()))
  );
