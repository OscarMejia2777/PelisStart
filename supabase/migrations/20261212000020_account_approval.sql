-- PelisStart migration 020: account approval gate (admin-approved signups).
-- profiles.approved = false -> pending request; admin approves via RPC.
-- Existing accounts are backfilled as approved so nobody gets locked out.

alter table public.profiles
  add column if not exists approved boolean not null default false;

update public.profiles set approved = true where approved = false;

create index if not exists idx_profiles_approved
  on public.profiles (approved, created_at desc);

-- Pending signup requests visible only to admins.
create or replace function public.admin_list_pending_users()
returns table (
  user_id uuid,
  email text,
  username text,
  display_name text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Se requiere acceso de administrador.';
  end if;
  return query
    select p.user_id, p.email, p.username, p.display_name, p.created_at
    from public.profiles p
    where p.approved = false
    order by p.created_at desc;
end;
$$;

revoke all on function public.admin_list_pending_users() from public, anon;
grant execute on function public.admin_list_pending_users() to authenticated;

-- Approve / revoke a user account (admin only).
create or replace function public.admin_set_user_approved(p_user_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Se requiere acceso de administrador.';
  end if;
  if p_user_id is null then
    raise exception 'user_id requerido.';
  end if;
  update public.profiles
  set approved = coalesce(p_approved, false),
      updated_at = now()
  where user_id = p_user_id;
end;
$$;

revoke all on function public.admin_set_user_approved(uuid, boolean) from public, anon;
grant execute on function public.admin_set_user_approved(uuid, boolean) to authenticated;
