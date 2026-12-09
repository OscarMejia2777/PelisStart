-- PelisStart migration 010: anonymous geo-IP stats (country/region/city).
-- The browser resolves its public IP once via a free geo API, caches it and
-- sends country/region/city with every web_event. No login, no accounts.

alter table public.web_events
  add column if not exists country_code text not null default '' check (length(country_code) <= 4),
  add column if not exists country text not null default '' check (length(country) <= 80),
  add column if not exists region text not null default '' check (length(region) <= 80),
  add column if not exists city text not null default '' check (length(city) <= 80);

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

  if v_key is not null then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values (v_key, new.event_type, coalesce(v_label, ''), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1,
          last_seen_at = now(),
          label = case when length(excluded.label) > 0 then excluded.label else public.web_stats.label end;
  end if;

  -- Device audience stats
  if length(trim(new.device_type)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('device:' || trim(new.device_type), 'device', trim(new.device_type), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now();
  end if;

  if length(trim(new.browser)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('browser:' || trim(new.browser), 'browser', trim(new.browser), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now();
  end if;

  if length(trim(new.os)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('os:' || trim(new.os), 'os', trim(new.os), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now();
  end if;

  if length(trim(new.lang)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('lang:' || left(trim(new.lang), 12), 'lang', left(trim(new.lang), 12), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now();
  end if;

  -- Geo stats
  if length(trim(new.country_code)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('country:' || upper(trim(new.country_code)), 'country',
            coalesce(nullif(trim(new.country), ''), upper(trim(new.country_code))), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now(),
          label = case when length(excluded.label) > 0 then excluded.label else public.web_stats.label end;
  end if;

  if length(trim(new.city)) > 0 then
    insert into public.web_stats (stat_key, event_type, label, count, last_seen_at)
    values ('city:' || left(lower(trim(new.city)), 60), 'city',
            left(trim(new.city), 80), 1, now())
    on conflict (stat_key) do update
      set count = public.web_stats.count + 1, last_seen_at = now(),
          label = case when length(excluded.label) > 0 then excluded.label else public.web_stats.label end;
  end if;

  return new;
end;
$$;

revoke all on function public.aggregate_web_event() from public, anon, authenticated;
