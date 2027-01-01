-- 24-hour class reminder emails.
--
-- A `reminded_at` marker on lessons prevents double-sending. An hourly pg_cron
-- job calls the `lesson-reminders` edge function, which emails every student
-- whose lesson starts in the next ~24h and hasn't been reminded yet.
--
-- Reuses the lead-followups secrets (Vault 'project_url' + 'followup_cron_secret',
-- matching the FOLLOWUP_CRON_SECRET edge secret) so no new config is needed.
--
-- Reversibility:
--   * Disable sending:  select cron.unschedule('lesson-reminders-hourly');
--   * Drop the marker:  alter table public.lessons drop column reminded_at;

-- 1) Reminder-sent marker (additive, nullable).
alter table public.lessons add column if not exists reminded_at timestamptz;

-- 2) Hourly reminder run (mirrors lead-followups-hourly). The edge function
--    itself is deployed separately; until then this job simply no-ops/errors
--    harmlessly in the cron log.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'lesson-reminders-hourly') then
    perform cron.unschedule('lesson-reminders-hourly');
  end if;
end $$;

select cron.schedule(
  'lesson-reminders-hourly',
  '13 * * * *',
  $cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/lesson-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'followup_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);
