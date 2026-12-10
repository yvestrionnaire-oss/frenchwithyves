-- Fix: a student can't reschedule a lesson that is awaiting a reschedule.
--
-- reschedule_lesson() guarded against rescheduling a lesson within 5 minutes of
-- its CURRENT (old) start time ("Too late to reschedule"). But a lesson that is
-- "reschedule pending" usually has an original time that has already lapsed —
-- that's precisely why it needs to be moved — so _current - now() is negative
-- and the guard always fired, blocking the student no matter how far in the
-- future the new slot is. The new slot itself is still protected by the
-- existing "at least 12 hours ahead" and "not in the past" / availability
-- checks, so skipping the old-time guard when a pending proposal exists is safe.

create or replace function public.reschedule_lesson(_lesson_id uuid, _new_slot timestamp with time zone)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  _current timestamptz;
  _duration int;
  _student uuid;
  _is_teacher boolean;
  _has_pending_proposal boolean;
begin
  select scheduled_at, duration_minutes, student_id into _current, _duration, _student
  from public.lessons where id = _lesson_id and status = 'scheduled';
  if _current is null then raise exception 'Lesson not found' using errcode = 'P0001'; end if;

  _is_teacher := public.has_role(auth.uid(), 'teacher'::app_role);
  if _student <> auth.uid() and not _is_teacher then
    raise exception 'Not allowed' using errcode = 'P0001';
  end if;

  -- A lesson with a pending reschedule proposal is explicitly awaiting a new
  -- time, so the "too late" guard on its OLD start time must not apply.
  _has_pending_proposal := exists (
    select 1 from public.reschedule_proposals
    where lesson_id = _lesson_id and status = 'pending'
  );
  if _current - now() < interval '5 minutes' and not _has_pending_proposal then
    raise exception 'Too late to reschedule' using errcode = 'P0003';
  end if;

  -- Students must pick a new time at least 12 hours out; teachers exempt.
  if not _is_teacher and _new_slot < now() + interval '12 hours' then
    raise exception 'Lessons must be rescheduled to a time at least 12 hours ahead.' using errcode = 'P0006';
  end if;

  perform 1
  from public.lessons l
  where l.status <> 'cancelled'
    and l.id <> _lesson_id
    and tstzrange(l.scheduled_at, l.scheduled_at + (l.duration_minutes || ' minutes')::interval, '[)')
        && tstzrange(_new_slot, _new_slot + (_duration || ' minutes')::interval, '[)')
  for update;

  if _new_slot < now() then raise exception 'Past slot' using errcode = 'P0001'; end if;
  if not public.is_lesson_time_available(_new_slot, _duration, _lesson_id) then
    raise exception 'That time is no longer available — please pick another slot.' using errcode = 'P0002';
  end if;

  update public.lessons
  set scheduled_at = _new_slot, rescheduled_from = _current
  where id = _lesson_id;

  update public.reschedule_proposals
  set status = 'accepted', responded_at = now()
  where lesson_id = _lesson_id and status = 'pending';

  insert into public.teacher_notifications (kind, student_id, lesson_id, payload)
  values ('lesson_rescheduled', _student, _lesson_id,
    jsonb_build_object('from', _current, 'to', _new_slot));
end $function$;
