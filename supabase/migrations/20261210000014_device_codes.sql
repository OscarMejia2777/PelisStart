-- Device sync codes: human-readable alias (PS-XXXX-XXXX) for device_id.
-- Optional feature: a user can share their code to link another browser/device
-- to the same device_store row, syncing favorites/history/progress.
-- Access is only through security-definer RPCs (RLS enabled, no policies).

create table if not exists public.device_codes (
  code text primary key check (code ~ '^PS-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  device_id uuid not null,
  created_at timestamptz not null default now()
);

create unique index if not exists device_codes_device_id_key
  on public.device_codes (device_id);

alter table public.device_codes enable row level security;

-- Returns the existing code for a device, or generates and stores a new one.
create or replace function public.device_ensure_code(p_device_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_i int;
begin
  if p_device_id is null then
    return null;
  end if;

  select code into v_code
    from public.device_codes
    where device_id = p_device_id;
  if found then
    return v_code;
  end if;

  loop
    v_code := 'PS-';
    for v_i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      if v_i = 4 then
        v_code := v_code || '-';
      end if;
    end loop;

    begin
      insert into public.device_codes (code, device_id)
      values (v_code, p_device_id);
      return v_code;
    exception when unique_violation then
      -- Rare collision: retry with a fresh code.
    end;
  end loop;
end;
$$;

-- Resolves a human code to its device_id. Tolerates lowercase and spaces.
create or replace function public.device_resolve_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select device_id into v_id
    from public.device_codes
    where code = upper(regexp_replace(trim(coalesce(p_code, '')), '\s+', '', 'g'));
  return v_id;
end;
$$;
