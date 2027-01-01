-- Keep reschedule_proposals self-cleaning so no stale "pending" requests linger.
--
-- Already handled elsewhere (no change needed here):
--   * student picks a time  -> reschedule_lesson() marks the proposal 'accepted'.
--   * teacher suggests, student accepts/declines -> student_accept_proposal() /
--     student_decline_proposal() resolve it.
-- The remaining gap is the CANCEL path: when a lesson is cancelled (or completed)
-- while a proposal is still 'pending', nothing resolved the proposal, leaving an
-- orphaned request that keeps showing to the student. This migration back-fills
-- existing orphans and adds a trigger so it can never happen again.

-- 1) Back-fill: resolve any pending proposal whose lesson is no longer 'scheduled'
--    (cancelled or completed). Pending proposals on still-scheduled lessons are
--    genuine and left untouched.
update public.reschedule_proposals rp
set status = 'cancelled', responded_at = now()
where rp.status = 'pending'
  and exists (
    select 1 from public.lessons l
    where l.id = rp.lesson_id and l.status <> 'scheduled'
  );

-- 2) Safety net: if a lesson leaves 'scheduled' (cancelled or completed) while a
--    proposal is still pending, cancel the proposal automatically.
CREATE OR REPLACE FUNCTION public.cancel_pending_proposals_on_lesson_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF new.status <> 'scheduled' AND new.status IS DISTINCT FROM old.status THEN
    UPDATE public.reschedule_proposals
    SET status = 'cancelled', responded_at = now()
    WHERE lesson_id = new.id AND status = 'pending';
  END IF;
  RETURN new;
END $function$;

DROP TRIGGER IF EXISTS trg_cancel_pending_proposals ON public.lessons;
CREATE TRIGGER trg_cancel_pending_proposals
  AFTER UPDATE OF status ON public.lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.cancel_pending_proposals_on_lesson_change();
