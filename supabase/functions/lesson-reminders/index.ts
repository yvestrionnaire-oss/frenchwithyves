// supabase/functions/lesson-reminders/index.ts
//
// Hourly job (pg_cron → pg_net, see migration 20261229150000). Emails every
// student whose lesson starts within the next ~24 hours and who hasn't been
// reminded yet, then stamps `reminded_at` so each lesson is reminded once.
//
// The server has no per-student timezone, so the reminder states the time in
// Lima (Yves's timezone) + UTC and links to the dashboard, which renders the
// student's own local time.
//
// Auth: header `x-cron-secret` must equal the FOLLOWUP_CRON_SECRET secret
// (shared with lead-followups so no new config is needed at deploy).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendEmail, type Email } from "../_shared/lead-emails.ts";

const BATCH = 100;
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://www.frenchwithyves.com";

type LessonRow = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  lesson_type: string;
  student_id: string;
};

function fmt(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function reminderEmail(lesson: LessonRow, name: string | null): Email {
  const lima = fmt(lesson.scheduled_at, "America/Lima");
  const utc = fmt(lesson.scheduled_at, "UTC");
  const greeting = name && name.trim() ? `Bonjour ${name.trim()},` : "Bonjour,";
  const what = lesson.lesson_type === "trial" ? "trial lesson" : "French lesson";
  return {
    subject: "Reminder: your lesson with Yves is tomorrow",
    body: [
      greeting,
      `This is a friendly reminder that your ${what} with Yves is coming up.`,
      `🗓 ${lima} (Lima time) — that's ${utc} UTC.`,
      `You can see the time in your own timezone and join the lesson from your dashboard: ${SITE_URL}/student`,
      `If you need to reschedule, you can do it from the dashboard too.`,
      `À bientôt !\nYves`,
    ],
  };
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("FOLLOWUP_CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const now = Date.now();
  const windowEnd = new Date(now + 24 * 60 * 60 * 1000).toISOString();
  const nowIso = new Date(now).toISOString();

  // Upcoming, not-yet-reminded lessons starting within the next 24h.
  const { data: due, error } = await admin
    .from("lessons")
    .select("id, scheduled_at, duration_minutes, lesson_type, student_id")
    .eq("status", "scheduled")
    .is("reminded_at", null)
    .gt("scheduled_at", nowIso)
    .lte("scheduled_at", windowEnd)
    .order("scheduled_at")
    .limit(BATCH);
  if (error) {
    console.error("fetch due lessons failed", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const summary = { due: due?.length ?? 0, sent: 0, failed: 0, skipped: 0 };

  for (const lesson of (due ?? []) as LessonRow[]) {
    const { data: profile } = await admin
      .from("profiles")
      .select("email, full_name")
      .eq("id", lesson.student_id)
      .maybeSingle();

    const to = profile?.email as string | undefined;
    if (!to) {
      // No email on file — stamp it so we don't retry this lesson forever.
      await admin.from("lessons").update({ reminded_at: new Date().toISOString() }).eq("id", lesson.id);
      summary.skipped++;
      continue;
    }

    try {
      await sendEmail({ to, email: reminderEmail(lesson, (profile?.full_name as string) ?? null) });
      await admin.from("lessons").update({ reminded_at: new Date().toISOString() }).eq("id", lesson.id);
      summary.sent++;
    } catch (err) {
      // Leave reminded_at null so the next hourly run retries.
      console.error(`reminder for lesson ${lesson.id} failed`, err);
      summary.failed++;
    }
  }

  return new Response(JSON.stringify(summary), {
    headers: { "Content-Type": "application/json" },
  });
});
