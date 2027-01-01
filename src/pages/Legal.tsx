import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { Seo } from "@/components/Seo";

/**
 * Legal pages: Privacy Policy, Terms of Service, Refund & Cancellation Policy.
 *
 * ⚠️ These are good-faith, GDPR-aware templates — not legal advice. Yves is not
 * a lawyer. Jurisdiction is set to France (sole trader); policy is: cancel or
 * reschedule up to 5 min before start (credit kept), no-show without prior
 * notice may forfeit the credit, 14-day refund window, 12-month credit validity. Before
 * relying on these, have a qualified French lawyer review them.
 */

// Single source of truth for details reused across all three documents.
const BUSINESS_NAME = "Yves Trionnaire";
const SITE = "frenchwithyves.com";
const CONTACT_EMAIL = "yvestrionnaire@gmail.com";
const LAST_UPDATED = "December 2026";

function LegalLayout({
  title,
  seoTitle,
  seoDescription,
  path,
  children,
}: {
  title: string;
  seoTitle: string;
  seoDescription: string;
  path: string;
  children: React.ReactNode;
}) {
  const { user, role } = useAuth();
  const backHref = user ? (role === "teacher" ? "/teacher" : "/student") : "/";
  const backLabel = user ? "Back to dashboard" : "Back to home";

  return (
    <div className="min-h-dvh bg-background">
      <Seo title={seoTitle} description={seoDescription} path={path} />
      <header className="border-b">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Button asChild variant="ghost" size="sm">
            <Link to={backHref}>
              <ArrowLeft className="h-4 w-4" /> {backLabel}
            </Link>
          </Button>
          <div className="text-sm font-semibold tracking-tight">French with Yves</div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 md:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>

        <div className="legal-prose mt-8 space-y-6 text-[15px] leading-relaxed text-foreground/90">
          {children}
        </div>

        <nav className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t pt-6 text-sm">
          <Link className="font-semibold text-primary hover:underline" to="/privacy">Privacy Policy</Link>
          <Link className="font-semibold text-primary hover:underline" to="/terms">Terms of Service</Link>
          <Link className="font-semibold text-primary hover:underline" to="/refunds">Refunds &amp; Cancellations</Link>
        </nav>
      </main>

      <style>{`
        .legal-prose h2 { font-size: 20px; font-weight: 700; margin-top: 28px; letter-spacing: -0.01em; }
        .legal-prose h3 { font-size: 16px; font-weight: 700; margin-top: 18px; }
        .legal-prose p { margin-top: 10px; }
        .legal-prose ul { margin-top: 10px; padding-left: 22px; list-style: disc; }
        .legal-prose li { margin-top: 6px; }
        .legal-prose a { color: hsl(var(--primary)); font-weight: 600; text-decoration: underline; }
        .legal-prose strong { font-weight: 700; }
      `}</style>
    </div>
  );
}

function Disclaimer() {
  return (
    <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
      <strong>Plain-language note:</strong> This page is written to be clear and fair, but it is a
      template and not formal legal advice. If anything here is unclear, email{" "}
      <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we'll explain.
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* PRIVACY POLICY                                                      */
/* ------------------------------------------------------------------ */
export function PrivacyPolicy() {
  return (
    <LegalLayout
      title="Privacy Policy"
      seoTitle="Privacy Policy — French with Yves"
      seoDescription="How French with Yves collects, uses, and protects your personal data, and the rights you have over it."
      path="/privacy"
    >
      <Disclaimer />

      <p>
        This Privacy Policy explains how {BUSINESS_NAME} ("we", "us", "I"), the operator of{" "}
        {SITE} (the "Service"), collects and uses your personal data when you create an account,
        book lessons, or contact us. We are the data controller for this information.
      </p>

      <h2>1. What we collect</h2>
      <ul>
        <li><strong>Account details</strong> — your name, email address, and a securely hashed password.</li>
        <li><strong>Booking data</strong> — the lessons you schedule, their dates and times, and lesson credits.</li>
        <li><strong>Payment records</strong> — a record of purchases and credits. Card and bank details are entered on PayPal or Wise and are <strong>never</strong> seen or stored by us.</li>
        <li><strong>Communications</strong> — messages you send us by email.</li>
        <li><strong>Technical data</strong> — basic information your browser sends (e.g. for keeping you signed in). We do not run advertising or third-party analytics trackers.</li>
      </ul>

      <h2>2. Why we use it (legal bases)</h2>
      <ul>
        <li><strong>To provide the Service</strong> — creating your account, scheduling lessons, and issuing Google Meet links (performance of a contract).</li>
        <li><strong>To take payment and manage credits</strong> (performance of a contract).</li>
        <li><strong>To contact you</strong> about your lessons, bookings, and account (performance of a contract and our legitimate interest in running the Service).</li>
        <li><strong>To meet legal obligations</strong>, such as keeping payment records.</li>
      </ul>

      <h2>3. Who we share it with</h2>
      <p>We use a small number of trusted service providers ("processors"). We do not sell your data.</p>
      <ul>
        <li><strong>Supabase</strong> — database, authentication, and storage.</li>
        <li><strong>Google</strong> — Google Calendar and Google Meet, to schedule lessons and create meeting links. Your name, email, and lesson time are shared to create the calendar event and invite.</li>
        <li><strong>PayPal and Wise</strong> — to process payments. They act as independent controllers of the payment details you enter with them.</li>
        <li><strong>Netlify</strong> — hosting of the website.</li>
      </ul>

      <h2>4. International transfers</h2>
      <p>
        Some of these providers process data outside your country, including in the United States.
        Where that happens, the transfer relies on appropriate safeguards (such as the providers'
        standard contractual clauses).
      </p>

      <h2>5. How long we keep it</h2>
      <p>
        We keep your account and booking data for as long as your account is active. If you ask us
        to delete your account, we remove your personal data within a reasonable period, except
        records we must keep for legal or accounting reasons (e.g. payment records).
      </p>

      <h2>6. Your rights</h2>
      <p>
        Under the EU GDPR (and equivalent rights where you live), you may access, correct, delete,
        or export your data, object to or restrict certain processing, and withdraw consent. To
        exercise any of these, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. You
        also have the right to complain to a data protection authority — in France, the Commission
        nationale de l'informatique et des libertés (CNIL).
      </p>

      <h2>7. Cookies &amp; similar technology</h2>
      <p>
        We use only <strong>strictly necessary</strong> storage (cookies / local storage) to keep
        you signed in and to run the site securely. We do not use advertising or tracking cookies,
        so no cookie-consent banner is required. See our{" "}
        <Link to="/terms">Terms of Service</Link> for how the Service works.
      </p>

      <h2>8. Children</h2>
      <p>
        The Service is intended for adults. If a learner is a minor, a parent or guardian must
        create and manage the account and agree to these terms on their behalf.
      </p>

      <h2>9. Changes &amp; contact</h2>
      <p>
        We may update this policy from time to time; the "last updated" date above will change.
        Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <p>
        {BUSINESS_NAME} operates this Service as an individual sole trader based in France. If this
        changes to a registered company, the registration number (e.g. SIRET) and registered
        address will be added here.
      </p>
    </LegalLayout>
  );
}

/* ------------------------------------------------------------------ */
/* TERMS OF SERVICE                                                    */
/* ------------------------------------------------------------------ */
export function TermsOfService() {
  return (
    <LegalLayout
      title="Terms of Service"
      seoTitle="Terms of Service — French with Yves"
      seoDescription="The terms that govern your use of French with Yves: accounts, lessons, payments, credits, and your responsibilities."
      path="/terms"
    >
      <Disclaimer />

      <p>
        These Terms govern your use of {SITE} and the private French lessons offered through it
        (the "Service"), operated by {BUSINESS_NAME}. By creating an account or booking a lesson,
        you agree to these Terms and to our <Link to="/privacy">Privacy Policy</Link>.
      </p>

      <h2>1. The Service</h2>
      <p>
        We provide one-to-one online French lessons delivered over Google Meet. Each lesson lasts
        60 minutes unless stated otherwise. Lessons are taught by {BUSINESS_NAME}.
      </p>

      <h2>2. Accounts</h2>
      <ul>
        <li>You must give accurate information and keep your login details secure.</li>
        <li>You are responsible for activity under your account.</li>
        <li>You must be an adult, or have a parent/guardian manage the account for you.</li>
      </ul>

      <h2>3. Lessons, credits &amp; booking</h2>
      <ul>
        <li>Lessons are purchased as <strong>credits</strong> in packages. One credit = one lesson.</li>
        <li>Credits are added to your account after payment and can be used to book available time slots.</li>
        <li>Booking, rescheduling, and cancellation are covered by our <Link to="/refunds">Refund &amp; Cancellation Policy</Link>.</li>
      </ul>

      <h2>4. Payment</h2>
      <p>
        Prices are shown on the pricing section of the site. Payment is made securely through
        PayPal or Wise. Credits appear in your account once payment is confirmed.
      </p>

      <h2>5. Your conduct</h2>
      <p>
        Please attend lessons on time and treat your teacher with respect. We may suspend or close
        accounts used for abusive, unlawful, or fraudulent behaviour.
      </p>

      <h2>6. Intellectual property</h2>
      <p>
        Lesson materials, the website, and its content are owned by {BUSINESS_NAME} and provided for
        your personal learning only. Please don't copy, resell, or redistribute them without
        permission.
      </p>

      <h2>7. Availability &amp; changes</h2>
      <p>
        We aim to keep the Service available but can't guarantee it will always be uninterrupted.
        We may occasionally need to reschedule a lesson; if we do, you won't lose the credit (see
        the <Link to="/refunds">Refund &amp; Cancellation Policy</Link>).
      </p>

      <h2>8. Liability</h2>
      <p>
        To the extent permitted by law, the Service is provided "as is". We are not liable for
        indirect or consequential loss. Nothing in these Terms limits any rights you have as a
        consumer that cannot be limited by law.
      </p>

      <h2>9. Governing law</h2>
      <p>
        These Terms are governed by the laws of France, without affecting any mandatory
        consumer-protection rights you have where you live.
      </p>

      <h2>10. Contact</h2>
      <p>
        Questions about these Terms? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalLayout>
  );
}

/* ------------------------------------------------------------------ */
/* REFUND & CANCELLATION POLICY                                        */
/* ------------------------------------------------------------------ */
export function RefundPolicy() {
  return (
    <LegalLayout
      title="Refund & Cancellation Policy"
      seoTitle="Refunds & Cancellations — French with Yves"
      seoDescription="How lesson credits, cancellations, rescheduling, and refunds work at French with Yves."
      path="/refunds"
    >
      <Disclaimer />

      <p>
        We want the booking experience to feel fair. This page explains how cancellations,
        rescheduling, and refunds work. It forms part of our{" "}
        <Link to="/terms">Terms of Service</Link>.
      </p>

      <h2>1. Rescheduling &amp; cancelling a lesson</h2>
      <ul>
        <li>You can reschedule or cancel a booked lesson up to <strong>5 minutes</strong> before it starts, and your credit stays in your account to use again.</li>
        <li>If you don't show up to a lesson without letting Yves know in advance (a "no-show"), that lesson's credit may be used up.</li>
        <li>If <strong>we</strong> need to cancel or reschedule a lesson, you will not lose the credit — it stays available for you to rebook.</li>
      </ul>

      <h2>2. Refunds on unused credits</h2>
      <ul>
        <li>Unused lesson credits can be refunded on request within <strong>14 days</strong> of purchase.</li>
        <li>After that period, credits remain valid for booking but are generally non-refundable, except where the law gives you a stronger right.</li>
        <li>Refunds are made to the original payment method (PayPal or Wise) and processed within a reasonable time.</li>
      </ul>

      <h2>3. Credit expiry</h2>
      <p>
        Lesson credits are valid for <strong>12 months</strong> from the date of purchase unless
        stated otherwise at the time of sale.
      </p>

      <h2>4. Consumer rights</h2>
      <p>
        If you are a consumer in the EU/UK or another region with a statutory "cooling-off" or
        withdrawal right, those rights apply in addition to this policy. Note that if you ask us to
        begin lessons during a cooling-off period, you may be charged for lessons already taken.
      </p>

      <h2>5. How to request a refund or raise an issue</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your account email and
        the lesson or purchase in question, and we'll sort it out.
      </p>
    </LegalLayout>
  );
}
