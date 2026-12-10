-- PelisStart migration 011: automatic retention for raw event logs.
-- web_events (raw usage log) is purged after 90 days; media_play_events after 365 days.
-- web_stats / media_play_stats aggregates are kept forever.
-- Uses pg_cron (Supabase built-in). If pg_cron is unavailable the migration still succeeds.

do $$
begin
  create extension if not exists pg_cron;
exception
  when others then
    raise notice 'pg_cron no disponible: %, la retención automática no quedó programada.', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'pelisstart-purge-web-events') then
    perform cron.unschedule('pelisstart-purge-web-events');
  end if;
  perform cron.schedule(
    'pelisstart-purge-web-events',
    '15 3 * * *',
    $$delete from public.web_events where created_at < now() - interval '90 days'$$
  );
exception
  when others then
    raise notice 'No se pudo programar pelisstart-purge-web-events: %', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'pelisstart-purge-play-events') then
    perform cron.unschedule('pelisstart-purge-play-events');
  end if;
  perform cron.schedule(
    'pelisstart-purge-play-events',
    '20 3 * * *',
    $$delete from public.media_play_events where created_at < now() - interval '365 days'$$
  );
exception
  when others then
    raise notice 'No se pudo programar pelisstart-purge-play-events: %', sqlerrm;
end $$;
