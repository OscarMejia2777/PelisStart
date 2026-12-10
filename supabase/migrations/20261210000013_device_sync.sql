-- Device-based sync for favorites/history (no user accounts).
-- Each browser generates a random UUID stored in localStorage; data is only
-- reachable through the security-definer RPCs below (direct table access is
-- denied by RLS for anon/authenticated roles).

create table if not exists public.device_store (
  device_id uuid primary key,
  favorites jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  progress jsonb not null default '{}'::jsonb,
  watched_episodes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.device_store enable row level security;
-- No policies on purpose: anon/authenticated cannot read or write the table
-- directly. All access goes through device_get / device_save.

create or replace function public.device_get(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.device_store%rowtype;
begin
  if p_device_id is null then
    return null;
  end if;
  select * into v_row
    from public.device_store
    where device_id = p_device_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'favorites', v_row.favorites,
    'history', v_row.history,
    'progress', v_row.progress,
    'watched_episodes', v_row.watched_episodes,
    'updated_at', v_row.updated_at
  );
end;
$$;

create or replace function public.device_save(
  p_device_id uuid,
  p_favorites jsonb,
  p_history jsonb,
  p_progress jsonb,
  p_watched_episodes jsonb
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ts timestamptz;
begin
  if p_device_id is null then
    return null;
  end if;
  insert into public.device_store (
    device_id, favorites, history, progress, watched_episodes, updated_at
  )
  values (
    p_device_id,
    coalesce(p_favorites, '[]'::jsonb),
    coalesce(p_history, '[]'::jsonb),
    coalesce(p_progress, '{}'::jsonb),
    coalesce(p_watched_episodes, '{}'::jsonb),
    now()
  )
  on conflict (device_id) do update set
    favorites = excluded.favorites,
    history = excluded.history,
    progress = excluded.progress,
    watched_episodes = excluded.watched_episodes,
    updated_at = now()
  returning updated_at into v_ts;
  return v_ts;
end;
$$;
