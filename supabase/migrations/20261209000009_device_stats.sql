-- PelisStart migration 009: anonymous device fingerprint on web_events.
-- No login required: the browser reports device type, browser, OS, screen,
-- language and timezone with every event. Aggregated into web_stats.

alter table public.web_events
  add column if not exists device_type text not null default '' check (length(device_type) <= 16),
  add column if not exists browser text not null default '' check (length(browser) <= 32),
  add column if not exists os text not null default '' check (length(os) <= 32),
  add column if not exists screen text not null default '' check (length(screen) <= 24),
  add column if not exists lang text not null default '' check (length(lang) <= 16),
  add column if not exists tz text not null default '' check (length(tz) <= 48);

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

  -- Device audience stats: every event carries the fingerprint.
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

  return new;
end;
$$;

revoke all on function public.aggregate_web_event() from public, anon, authenticated;
