// supabase/functions/submit-lead/index.ts
//
// Public endpoint behind the /trial landing page form. Validates input, stores
// (or refreshes) the lead with the service role, emails the visitor a
// confirmation and alerts Yves. Emails are best-effort: a Resend outage never
// loses the lead.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { confirmationEmail, sendEmail, teacherAlertEmail, type Lead } from "../_shared/lead-emails.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const LEVELS = ["beginner", "elementary", "intermediate", "advanced"];
const GOALS = ["travel", "work", "relocation", "family", "exam", "fun"];
const ATTR = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "landing_path", "referrer"] as const;

const str = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  // Bot traps: hidden honeypot field filled in, or form submitted implausibly fast.
  // Pretend success so bots don't retry.
  if (str(body.website, 200) || (typeof body.elapsed_ms === "number" && body.elapsed_ms < 2500)) {
    return json({ ok: true });
  }

  const name = str(body.name, 120);
  const email = str(body.email, 254)?.toLowerCase() ?? null;
  if (!name) return json({ error: "Please enter your name." }, 400);
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Please enter a valid email." }, 400);

  const level = LEVELS.includes(body.level as string) ? (body.level as string) : null;
  const goal = GOALS.includes(body.goal as string) ? (body.goal as string) : null;
  const attribution = (body.attribution ?? {}) as Record<string, unknown>;

  const fields: Record<string, unknown> = {
    name,
    email,
    level,
    goal,
    timezone: str(body.timezone, 64),
    availability: str(body.availability, 500),
    message: str(body.message, 1000),
  };

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: existing } = await admin.from("leads").select("id, status").eq("email", email).maybeSingle();

  let lead: Lead | null = null;
  if (existing) {
    // Repeat request: refresh details; re-open the lead if it had gone cold.
    // (Attribution stays first-touch.) Status change resets the sequence via trigger.
    const reopen = ["lost", "unsubscribed"].includes(existing.status);
    const { data, error } = await admin
      .from("leads")
      .update({ ...fields, ...(reopen ? { status: "new" } : {}) })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) {
      console.error("lead update failed", error);
      return json({ error: "Something went wrong — please email me directly." }, 500);
    }
    lead = data as Lead;
  } else {
    const attr: Record<string, string | null> = {};
    for (const k of ATTR) attr[k] = str(attribution[k], k === "referrer" || k === "landing_path" ? 500 : 200);
    const { data, error } = await admin
      .from("leads")
      .insert({
        ...fields,
        ...attr,
        followup_step: 0,
        next_followup_at: new Date(Date.now() + 48 * 3600_000).toISOString(), // = SEQUENCES.new[0].delayHours
      })
      .select("*")
      .single();
    if (error) {
      console.error("lead insert failed", error);
      return json({ error: "Something went wrong — please email me directly." }, 500);
    }
    lead = data as Lead;
  }

  const results = await Promise.allSettled([
    sendEmail({ to: lead.email, email: confirmationEmail(lead), lead }),
    (() => {
      const teacher = Deno.env.get("TEACHER_EMAIL");
      return teacher ? sendEmail({ to: teacher, email: teacherAlertEmail(lead!) }) : Promise.resolve("skipped");
    })(),
  ]);
  results.forEach((r) => r.status === "rejected" && console.error("lead email failed:", r.reason));
  if (results[0].status === "fulfilled") {
    await admin.from("leads").update({ last_emailed_at: new Date().toISOString() }).eq("id", lead.id);
  }

  return json({ ok: true });
});
