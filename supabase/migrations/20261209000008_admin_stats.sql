-- PelisStart migration 008: superadmin access for the stats dashboard.
--
-- Whitelist: insert your user into public.admin_users via SQL/dashboard after
-- creating the auth user (Authentication -> Users -> Add user). Example:
--   insert into public.admin_users (user_id, email)
--   select id, email from auth.users where email = 'tu@correo.com';

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- A signed-in user can only check whether THEY are admin (used by the login gate).
create policy "Users can check own admin row"
  on public.admin_users for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- No client-side insert/update/delete: admins are managed via SQL / service role.

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

-- Admins can read the raw event logs and media play log.
create policy "Admins can view web events"
  on public.web_events for select
  to authenticated
  using (private.is_admin());

create policy "Admins can view play events"
  on public.media_play_events for select
  to authenticated
  using (private.is_admin());

-- Admins can purge stats data.
create policy "Admins can delete web events"
  on public.web_events for delete
  to authenticated
  using (private.is_admin());

create policy "Admins can delete play events"
  on public.media_play_events for delete
  to authenticated
  using (private.is_admin());

create policy "Admins can delete web stats"
  on public.web_stats for delete
  to authenticated
  using (private.is_admin());

create policy "Admins can delete play stats"
  on public.media_play_stats for delete
  to authenticated
  using (private.is_admin());
