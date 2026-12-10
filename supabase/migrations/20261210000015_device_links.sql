-- Device links: lets a device join another device's sync identity.
-- Each browser keeps its own device_id (member_id); the link points it at the
-- owner device_id whose device_store row it shares. The owner can list and
-- revoke members; a revoked member falls back to its own row on next load.
-- Access only via security-definer RPCs (RLS enabled, no policies).

create table if not exists public.device_links (
  member_id uuid primary key,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_device_links_owner
  on public.device_links (owner_id, created_at);

alter table public.device_links enable row level security;

-- Claims a sync code for this member device. Returns the owner device_id,
-- or null when the code does not exist.
create or replace function public.device_claim(p_member_id uuid, p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if p_member_id is null then
    return null;
  end if;
  v_owner := public.device_resolve_code(p_code);
  if v_owner is null or v_owner = p_member_id then
    return null;
  end if;
  insert into public.device_links (member_id, owner_id)
  values (p_member_id, v_owner)
  on conflict (member_id) do update
    set owner_id = excluded.owner_id,
        created_at = now();
  return v_owner;
end;
$$;

-- Returns the owner device_id a member is currently linked to (null = unlinked).
create or replace function public.device_linked_owner(p_member_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select owner_id into v_owner
    from public.device_links
    where member_id = p_member_id;
  return v_owner;
end;
$$;

-- Lists member devices linked to an owner device.
create or replace function public.device_list_members(p_owner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_owner_id is null then
    return '[]'::jsonb;
  end if;
  select coalesce(
    jsonb_agg(
      jsonb_build_object('member_id', member_id, 'created_at', created_at)
      order by created_at
    ),
    '[]'::jsonb
  )
    into v_result
    from public.device_links
    where owner_id = p_owner_id;
  return v_result;
end;
$$;

-- Removes a link. Works for the owner revoking a member and for a member
-- unlinking itself (it knows both ids).
create or replace function public.device_unlink(p_owner_id uuid, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.device_links
    where owner_id = p_owner_id
      and member_id = p_member_id;
end;
$$;
