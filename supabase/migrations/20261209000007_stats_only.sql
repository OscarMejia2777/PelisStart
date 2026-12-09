-- PelisStart migration 007: stats-only backend.
-- Removes all account/user data (profiles, favorites, history, advent, subscription requests,
-- auth helpers) and keeps only anonymous usage statistics:
--   media_play_events -> media_play_stats   (top "más vistas")
--   web_events        -> web_stats          (visits, searches, media views, providers)
--
-- WARNING: this DROPS all user tables and their data. Run only if account features are gone for good.

-- ============================================================
-- 1. Remove account/user system
-- ============================================================

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

drop table if exists public.subscription_requests;
drop table if exists public.user_advent_progress;
drop table if exists public.user_watch_history;
drop table if exists public.user_favorites;
drop table if exists public.profiles;

drop schema if exists private cascade;

-- ============================================================
-- 2. media_play_events: anonymous play log (powers "Top" feed)
-- ============================================================

-- Anyone (including anonymous visitors) can record a play; nobody can read the raw log.
-- Drop the legacy policy before dropping user_id because the old policy's WITH CHECK references user_id.
drop policy if exists "Anyone can record a play event" on public.media_play_events;

alter table public.media_play_events
  add column if not exists provider text not null default '';

alter table public.media_play_events
  drop column if exists user_id;

drop index if exists public.idx_media_play_events_user_id;

create policy "Anyone can record a play event"
  on public.media_play_events for insert
  to anon, authenticated
  with check (
    length(trim(media_id)) between 1 and 64
    and length(trim(title)) between 1 and 240
    and media_type in ('movie', 'serial')
    and length(coalesce(provider, '')) <= 64
  );

-- ============================================================
-- 3. web_events: generic anonymous usage events
-- ============================================================

create table if not exists public.web_events (
  id bigint generated always as identity primary key,
  session_id text not null default '' check (length(session_id) <= 64),
  event_type text not null check (event_type in (
    'page_view', 'search', 'media_view', 'provider_select', 'play', 'section_view',
    'advent_open', 'advent_reset'
  )),
  media_id text not null default '' check (length(media_id) <= 64),
  media_type text not null default '' check (length(media_type) <= 16),
  title text not null default '' check (length(title) <= 240),
  query text not null default '' check (length(query) <= 120),
  provider text not null default '' check (length(provider) <= 64),
  section text not null default '' check (length(section) <= 32),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_web_events_type_created
  on public.web_events (event_type, created_at desc);
create index if not exists idx_web_events_session
  on public.web_events (session_id);

alter table public.web_events enable row level security;

-- Clients can only INSERT events. Raw events are not readable from the browser.
create policy "Anyone can record web events"
  on public.web_events for insert
  to anon, authenticated
  with check (
    length(trim(session_id)) between 1 and 64
    and event_type in ('page_view', 'search', 'media_view', 'provider_select', 'play', 'section_view', 'advent_open', 'advent_reset')
  );

-- ============================================================
-- 4. web_stats: aggregated counters readable by everyone
-- ============================================================

create table if not exists public.web_stats (
  stat_key text primary key,
  event_type text not null,
  label text not null default '',
  count bigint not null default 0 check (count >= 0),
  last_seen_at timestamptz not null default now()
);

alter table public.web_stats enable row level security;

create policy "Public can read web stats"
  on public.web_stats for select
  to anon, authenticated
  using (true);

create or replace function public.aggregate_web_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_label text;
begin
  v_key := null;
  v_label := null;

  if new.event_type = 'search' and length(trim(new.query)) > 0 then
    v_key := 'search:' || left(lower(trim(new.query)), 80);
    v_label := left(trim(new.query), 120);
  elsif new.event_type = 'media_view' and length(trim(new.media_id)) > 0 then
    v_key := 'media_view:' || trim(new.media_id);
    v_label := left(trim(new.title), 240);
  elsif new.event_type in ('provider_select', 'play') and length(trim(new.provider)) > 0 then
    v_key := case when new.event_type = 'play' then 'provider_play:' else 'provider_select:' end
      || trim(new.provider);
    v_label := trim(new.provider);
  elsif new.event_type = 'page_view' then
    v_key := 'page_view:' || to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD');
    v_label := to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD');
  elsif new.event_type = 'section_view' and length(trim(new.section)) > 0 then
    v_key := 'section:' || trim(new.section);
    v_label := trim(new.section);
  elsif new.event_type = 'advent_open' then
    v_key := 'advent_day:' || coalesce(nullif(trim(new.meta ->> 'day'), ''), '0');
    v_label := 'Adviento día ' || coalesce(nullif(trim(new.meta ->> 'day'), ''), '0');
  elsif new.event_type = 'advent_reset' then
    v_key := 'advent_reset:' || to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD');
    v_label := 'Reset Adviento ' || to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD');
  end if;

  if v_key is null then
    return new;
  end if;

  insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
  values (v_key, new.event_type, coalesce(v_label, ''), 1, now())
  on conflict (stat_key) do update
    set count = public.web_stats.count + 1,
        last_seen_at = now(),
        label = case when length(excluded.label) > 0 then excluded.label else public.web_stats.label end;

  return new;
end;
$$;

revoke all on function public.aggregate_web_event() from public, anon, authenticated;

drop trigger if exists on_web_event_insert on public.web_events;
create trigger on_web_event_insert
  after insert on public.web_events
  for each row execute function public.aggregate_web_event();
