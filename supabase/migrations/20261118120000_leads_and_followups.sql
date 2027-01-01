-- Student acquisition: free-trial leads + automated email follow-up.
--
-- Flow:
--   Google Ads → /trial landing → submit-lead edge function inserts here
--   (service role; visitors have no direct table access) → confirmation email
--   + alert to Yves. Yves moves the lead through statuses from the teacher
--   dashboard; each status has its own email sequence, sent hourly by the
--   lead-followups edge function (pg_cron below). A lead stops receiving emails
--   once it is 'scheduled', 'converted', 'lost' or 'unsubscribed', or as soon as
--   the follow-up job sees a paid purchase from an account with the same email.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  level text check (level in ('beginner', 'elementary', 'intermediate', 'advanced')),
  goal text check (goal in ('travel', 'work', 'relocation', 'family', 'exam', 'fun')),
  timezone text check (char_length(timezone) <= 64),
  availability text check (char_length(availability) <= 500),
  message text check (char_length(message) <= 1000),

  status text not null default 'new'
    check (status in ('new', 'scheduled', 'trial_done', 'converted', 'lost', 'unsubscribed')),
  trial_at timestamptz,
  notes text,
  user_id uuid references public.profiles(id) on delete set null,

  -- First-touch attribution (captured client-side from the ad click URL).
  utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
  gclid text, landing_path text, referrer text,

  -- Follow-up state machine (see lead-followups/index.ts for the sequences).
  followup_step int not null default 0,
  next_followup_at timestamptz,
  last_emailed_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid() unique
);

-- One lead per email address; a repeat submission updates the existing row.
create unique index if not exists leads_email_key on public.leads (lower(email));
create index if not exists leads_due_idx on public.leads (next_followup_at)
  where next_followup_at is not null;

alter table public.leads enable row level security;

create policy "teachers read leads" on public.leads
  for select to authenticated using (public.has_role(auth.uid(), 'teacher'));
create policy "teachers update leads" on public.leads
  for update to authenticated using (public.has_role(auth.uid(), 'teacher'))
  with check (public.has_role(auth.uid(), 'teacher'));
create policy "teachers delete leads" on public.leads
  for delete to authenticated using (public.has_role(auth.uid(), 'teacher'));

grant select, update, delete on public.leads to authenticated;
grant all on public.leads to service_role;

-- When a lead's status changes, restart the follow-up sequence for the new
-- status. First-step delays must match SEQUENCES in lead-followups/index.ts.
create or replace function public.leads_on_status_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.followup_step := 0;
    new.next_followup_at := case new.status
      when 'new'        then now() + interval '2 days'
      when 'trial_done' then now() + interval '2 hours'
      else null
    end;
  end if;
  return new;
end $$;

drop trigger if exists leads_status_change on public.leads;
create trigger leads_status_change
  before update on public.leads
  for each row execute function public.leads_on_status_change();

-- Hourly follow-up run. Requires two Vault secrets (create once, see
-- marketing/README.md):  'project_url'  and  'followup_cron_secret'
-- (the latter must equal the FOLLOWUP_CRON_SECRET edge-function secret).
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'lead-followups-hourly') then
    perform cron.unschedule('lead-followups-hourly');
  end if;
end $$;

select cron.schedule(
  'lead-followups-hourly',
  '7 * * * *',
  $cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/lead-followups',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'followup_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);
