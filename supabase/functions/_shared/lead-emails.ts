// Shared email sending (Resend) + the copy for every lead email.
//
// Env (edge-function secrets):
//   RESEND_API_KEY   – Resend API key
//   FOLLOWUP_FROM    – verified sender, e.g. "Yves Trionnaire <yves@frenchwithyves.com>"
//   TEACHER_EMAIL    – where replies and new-lead alerts go
//   SITE_URL         – defaults to https://frenchwithyves.com

export type Lead = {
  id: string;
  name: string;
  email: string;
  level: string | null;
  goal: string | null;
  timezone: string | null;
  availability: string | null;
  message: string | null;
  status: string;
  followup_step: number;
  unsubscribe_token: string;
  utm_source?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
};

export type Email = { subject: string; body: string[] }; // body = paragraphs (plain text)

export const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://frenchwithyves.com").replace(/\/$/, "");

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const firstName = (l: Lead) => l.name.trim().split(/\s+/)[0] || "there";

const GOAL_LINE: Record<string, string> = {
  travel: "getting comfortable speaking French on your travels",
  work: "using French confidently at work",
  relocation: "settling into life in a French-speaking country",
  family: "talking with French-speaking family and friends",
  exam: "getting ready for your French exam",
  fun: "finally enjoying French for its own sake",
};
const goalLine = (l: Lead) => GOAL_LINE[l.goal ?? ""] ?? "speaking real, usable French";

const signupUrl = (campaign: string) =>
  `${SITE_URL}/auth?utm_source=email&utm_medium=followup&utm_campaign=${campaign}`;

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

/** Sent immediately when someone requests a trial. */
export function confirmationEmail(l: Lead): Email {
  return {
    subject: "Your free French trial call — next step",
    body: [
      `Bonjour ${firstName(l)},`,
      `Merci! I got your request for a free 20-minute trial call. I'll reply personally within 24 hours with a time and a Google Meet link.`,
      l.availability
        ? `You mentioned you're usually free: "${l.availability}". I'll pick something in that window.`
        : `To speed things up, just reply with two or three times that work for you (and your time zone).`,
      `In the call we'll do three things: a relaxed level check (no exam, I promise), talk about your goal — ${goalLine(l)} — and I'll show you exactly how I'd get you there.`,
      `À très vite,\nYves`,
    ],
  };
}

/** Internal alert to Yves. Not part of any sequence. */
export function teacherAlertEmail(l: Lead): Email {
  const src = [l.utm_source, l.utm_campaign, l.utm_term].filter(Boolean).join(" / ") || "direct";
  return {
    subject: `New trial request: ${l.name}`,
    body: [
      `Name: ${l.name}`,
      `Email: ${l.email}`,
      `Level: ${l.level ?? "—"}   Goal: ${l.goal ?? "—"}`,
      `Time zone: ${l.timezone ?? "—"}`,
      `Availability: ${l.availability ?? "—"}`,
      `Message: ${l.message ?? "—"}`,
      `Source: ${src}`,
      `Reply to this email to answer them directly. Mark the lead "Scheduled" in your dashboard once the call is booked so the reminders stop.`,
    ],
  };
}

type Step = { delayHours: number; render: (l: Lead) => Email };

/**
 * Follow-up sequences keyed by lead status. `delayHours` is the wait before
 * that step (step 0's delay counts from the status change and MUST match
 * leads_on_status_change() in the migration).
 */
export const SEQUENCES: Record<string, Step[]> = {
  // Requested a trial but the call hasn't been booked yet.
  new: [
    {
      delayHours: 48,
      render: (l) => ({
        subject: "Still up for your free French call?",
        body: [
          `Bonjour ${firstName(l)},`,
          `Just making sure my last email didn't get buried. Your free 20-minute trial is still waiting for you.`,
          `Reply with two or three times that suit you this week and I'll send the Meet link straight away.`,
          `Yves`,
        ],
      }),
    },
    {
      delayHours: 72,
      render: (l) => ({
        subject: "A quick French tip (and an open door)",
        body: [
          `Bonjour ${firstName(l)},`,
          `Here's one thing I teach every new student: swap "Je veux" (I want) for "Je voudrais" (I would like). It instantly makes you sound polite and natural — in cafés, shops, anywhere.`,
          `I won't keep filling your inbox. If you'd still like your free trial call, simply reply to this email whenever you're ready — it doesn't expire.`,
          `Bonne journée,\nYves`,
        ],
      }),
    },
  ],

  // Had the trial call; now convert to a paid package.
  trial_done: [
    {
      delayHours: 2,
      // Prices below must match src/lib/packages.ts.
      render: (l) => ({
        subject: "Merci for today — your next step",
        body: [
          `Bonjour ${firstName(l)},`,
          `It was great meeting you today. As promised, here's how to keep the momentum going toward ${goalLine(l)}:`,
          `1. Create your account: ${signupUrl("trial_done_1")}\n2. Pick a package — most students start with 10 lessons ($188, $18.80/hour).\n3. Book your first lesson straight from the calendar. You'll get a Meet link automatically.`,
          `The first two weeks matter most: one or two lessons a week is the rhythm where you start hearing real progress.`,
          `Yves`,
        ],
      }),
    },
    {
      delayHours: 48,
      render: (l) => ({
        subject: "What your first 10 lessons look like",
        body: [
          `Bonjour ${firstName(l)},`,
          `A lot of people ask what they'll actually be able to do after a first block of lessons. If you're ${l.level ? `${/^[aeiou]/.test(l.level) ? "an" : "a"} ${l.level} learner` : "like most learners"} and your goal is ${goalLine(l)}, 10 lessons is usually where you stop translating in your head for everyday situations and start reacting in French.`,
          `Every lesson is built around you — your goal, your mistakes, your vocabulary — not a textbook.`,
          `If you'd like to start, it takes two minutes: ${signupUrl("trial_done_2")}`,
          `Yves`,
        ],
      }),
    },
    {
      delayHours: 96,
      render: (l) => ({
        subject: "Any questions before you start?",
        body: [
          `Bonjour ${firstName(l)},`,
          `Last note from me — I know life gets busy. If anything is holding you back (schedule, budget, what to focus on), just hit reply and tell me. I read every message and I'm happy to find something that works.`,
          `And when you're ready: ${signupUrl("trial_done_3")}`,
          `À bientôt j'espère,\nYves`,
        ],
      }),
    },
  ],
};

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

export function unsubscribeUrl(l: Lead) {
  const base = Deno.env.get("SUPABASE_URL") ?? "";
  return `${base}/functions/v1/lead-unsubscribe?t=${encodeURIComponent(l.unsubscribe_token)}`;
}

function toHtml(paragraphs: string[], footer?: string) {
  const ps = paragraphs
    .map((p) => {
      const linked = esc(p)
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0a6b52">$1</a>')
        .replace(/\n/g, "<br>");
      return `<p style="margin:0 0 16px">${linked}</p>`;
    })
    .join("");
  const foot = footer
    ? `<p style="margin:28px 0 0;font-size:12px;color:#78857d">${footer}</p>`
    : "";
  return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#16201c;max-width:560px">${ps}${foot}</div>`;
}

/** Sends one email via Resend. Returns the Resend id, throws on failure. */
export async function sendEmail(opts: {
  to: string;
  email: Email;
  lead?: Lead; // when set, adds unsubscribe link + headers
}): Promise<string> {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FOLLOWUP_FROM");
  if (!key || !from) throw new Error("RESEND_API_KEY / FOLLOWUP_FROM not configured");
  const replyTo = Deno.env.get("TEACHER_EMAIL");

  const unsub = opts.lead ? unsubscribeUrl(opts.lead) : null;
  const footer = unsub
    ? `You're receiving this because you requested a free trial at frenchwithyves.com. <a href="${unsub}" style="color:#78857d">Unsubscribe</a>`
    : undefined;
  const text = opts.email.body.join("\n\n") + (unsub ? `\n\n—\nUnsubscribe: ${unsub}` : "");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [opts.to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: opts.email.subject,
      html: toHtml(opts.email.body, footer),
      text,
      ...(unsub
        ? { headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
        : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status}: ${JSON.stringify(data)}`);
  return data.id as string;
}
