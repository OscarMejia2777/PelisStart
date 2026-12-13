-- PelisStart migration 018: watch events log per user/profile.
-- Append-only playback events used for "Seguir viendo", completados,
-- retention stats and future recommendations. RLS: each user reads/writes own rows.

create table if not exists public.user_watch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid references public.user_profiles(id) on delete cascade,
  media_id text not null,
  media_type text not null default 'movie',
  season integer,
  episode integer,
  event_type text not null,
  progress_seconds integer not null default 0,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_watch_events_user_media
  on public.user_watch_events (user_id, media_id, created_at desc);

create index if not exists idx_user_watch_events_profile
  on public.user_watch_events (user_id, profile_id, created_at desc);

create index if not exists idx_user_watch_events_type
  on public.user_watch_events (user_id, event_type, created_at desc);

alter table public.user_watch_events enable row level security;

drop policy if exists "Users can view own watch events" on public.user_watch_events;
drop policy if exists "Users can insert own watch events" on public.user_watch_events;
drop policy if exists "Users can delete own watch events" on public.user_watch_events;

create policy "Users can view own watch events"
  on public.user_watch_events for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own watch events"
  on public.user_watch_events for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own watch events"
  on public.user_watch_events for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.user_watch_events to authenticated;
revoke all on public.user_watch_events from anon;
