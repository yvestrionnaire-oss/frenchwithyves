// supabase/functions/lead-followups/index.ts
//
// Hourly job (pg_cron → pg_net, see migration 20261118120000). Sends the next
// email in each due lead's sequence (SEQUENCES in _shared/lead-emails.ts) and
// schedules the one after. Before emailing, auto-converts any lead whose email
// belongs to an account with a paid package, so buyers never get nudged.
//
// Auth: header `x-cron-secret` must equal the FOLLOWUP_CRON_SECRET secret.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { SEQUENCES, sendEmail, type Lead } from "../_shared/lead-emails.ts";

const BATCH = 50;

Deno.serve(async (req) => {
  const secret = Deno.env.get("FOLLOWUP_CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: due, error } = await admin
    .from("leads")
    .select("*")
    .in("status", Object.keys(SEQUENCES))
    .not("next_followup_at", "is", null)
    .lte("next_followup_at", new Date().toISOString())
    .order("next_followup_at")
    .limit(BATCH);
  if (error) {
    console.error("fetch due leads failed", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const summary = { due: due?.length ?? 0, sent: 0, converted: 0, failed: 0 };

  for (const lead of (due ?? []) as Lead[]) {
    // 1) Already a paying student? Mark converted and skip.
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", lead.email.replace(/[\\%_]/g, (c) => `\\${c}`)) // case-insensitive exact match
      .limit(1)
      .maybeSingle();
    if (profile) {
      const { count } = await admin
        .from("purchase_requests")
        .select("id", { count: "exact", head: true })
        .eq("student_id", profile.id)
        .eq("status", "paid");
      if ((count ?? 0) > 0) {
        await admin.from("leads").update({ status: "converted", user_id: profile.id }).eq("id", lead.id);
        summary.converted++;
        continue;
      }
    }

    // 2) Send the current step.
    const steps = SEQUENCES[lead.status];
    const step = steps?.[lead.followup_step];
    if (!step) {
      await admin.from("leads").update({ next_followup_at: null }).eq("id", lead.id);
      continue;
    }

    try {
      await sendEmail({ to: lead.email, email: step.render(lead), lead });
    } catch (e) {
      console.error(`followup failed for lead ${lead.id}`, e);
      summary.failed++;
      // Retry next run, but back off an hour so a bad address doesn't block the queue.
      await admin
        .from("leads")
        .update({ next_followup_at: new Date(Date.now() + 3600_000).toISOString() })
        .eq("id", lead.id);
      continue;
    }

    const nextStep = steps[lead.followup_step + 1];
    await admin
      .from("leads")
      .update({
        followup_step: lead.followup_step + 1,
        last_emailed_at: new Date().toISOString(),
        next_followup_at: nextStep ? new Date(Date.now() + nextStep.delayHours * 3600_000).toISOString() : null,
      })
      // Guard against a status change (which resets the sequence) racing this run.
      .eq("id", lead.id)
      .eq("status", lead.status)
      .eq("followup_step", lead.followup_step);
    summary.sent++;
  }

  console.log("lead-followups", summary);
  return new Response(JSON.stringify(summary), { headers: { "Content-Type": "application/json" } });
});
