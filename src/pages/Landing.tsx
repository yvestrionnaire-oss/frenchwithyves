import { useEffect, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Award, MonitorPlay, CalendarClock, Target,
  Sprout, Briefcase, Plane, GraduationCap, Backpack,
  type LucideIcon,
} from "lucide-react";
import heroPhoto from "@/assets/yves-hero.jpg";

import { useAuth } from "@/lib/auth";
import { PACKAGES } from "@/lib/packages";
import { useCurrency, priceFor, formatPrice, type Currency } from "@/lib/currency";
import { Seo } from "@/components/Seo";
import { LandingNav, LandingFooter, LandingAbout, LandingReviews } from "@/components/landing/SiteChrome";

// Four-step "how it works" — the booking flow, trimmed (account → pay → book → meet).
const STEPS: { n: string; title: string; body: string }[] = [
  { n: "01", title: "Create your account", body: "Free, with your email — it takes less than a minute." },
  { n: "02", title: "Choose a package", body: "Pick 1, 5, 10, or 20 lessons and pay securely with PayPal or Wise." },
  { n: "03", title: "Book your slot", body: "The calendar opens — choose any open time that fits your week." },
  { n: "04", title: "Meet on Google Meet", body: "Your link is created automatically. Join the call and start speaking." },
];

// Why-Yves feature grid — adapted from Langu's 2×2 icon row, in our palette.
const FEATURES: { Icon: LucideIcon; title: string; body: string }[] = [
  { Icon: Award, title: "A real certified teacher", body: "DAEFLE certified and native from France, with 10+ years teaching. You learn from one expert, every single lesson." },
  { Icon: MonitorPlay, title: "Simple, reliable lessons", body: "One-to-one over Google Meet. Nothing to install — click your link and start speaking straight away." },
  { Icon: CalendarClock, title: "Private lessons, your schedule", body: "Mornings, afternoons or evenings? Book flexibly around work, family and everything else." },
  { Icon: Target, title: "A plan built around you", body: "Travel, work, exams or fluency — every lesson is shaped around your goal, not a fixed syllabus." },
];

const STATS: { value: string; label: string }[] = [
  { value: "9,648", label: "Lessons taught" },
  { value: "544", label: "Students" },
  { value: "10+ yrs", label: "Experience" },
  { value: "5.0 / 5", label: "Rating" },
];

// "Who it's for" — qualifies the visitor, laid out as a winding journey path
// (adapted from Langu's "Who is Langu for?" section), in our palette.
const WHO_FOR: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: Sprout,
    title: "Starting from zero",
    body: "Never studied French, or only a little at school. You build real, speakable French from your very first lesson — no dry textbook drills.",
  },
  {
    Icon: Briefcase,
    title: "Busy professionals",
    body: "French for work, meetings, or a move to a French-speaking country — lessons that fit neatly around a full schedule.",
  },
  {
    Icon: Plane,
    title: "Travellers & expats",
    body: "Planning a trip or settling into life in France? Learn the French you'll actually use day to day, from the start.",
  },
  {
    Icon: GraduationCap,
    title: "Exams & confidence",
    body: "Preparing for DELF or DALF, or picking French back up after years away to speak with real confidence again.",
  },
  {
    Icon: Backpack,
    title: "Kids & teens",
    body: "Patient, playful lessons that make French fun for younger learners — building real confidence from an early age.",
  },
];

// FAQ — grounded in how the service actually works (credits, Meet,
// PayPal or Wise, reschedule). Rendered as native <details> accordions.
const FAQS: { q: string; a: string }[] = [
  {
    q: "Do I need to speak French already?",
    a: "Not at all. I teach complete beginners right through to advanced speakers. In your first lesson we find your level together and build from there.",
  },
  {
    q: "How do the lessons work?",
    a: "Each lesson is 60 minutes, one-to-one, online over Google Meet. You pick any open slot in the calendar and a Meet link is created and emailed to you automatically.",
  },
  {
    q: "How do I pay?",
    a: "Buy lesson credits securely with PayPal or Wise, in US dollars or euros. Your credits land in your account and stay there until you book.",
  },
  {
    q: "What if I need to reschedule?",
    a: "Life happens. You can cancel or reschedule a lesson from your account, and the credit goes straight back for you to use another time.",
  },
  {
    q: "Can you prepare me for travel, work, or exams?",
    a: "Yes. Every lesson is built around your goal — everyday conversation, professional French, settling into life in France, or exam prep. The focus is always real, usable French.",
  },
];

export default function Landing() {
  const { user, role, loading } = useAuth();
  const { currency, setCurrency } = useCurrency();

  // Scroll-reveal: fade + rise each section as it scrolls into view, plus the
  // per-item entrance animations (.lp-anim: staggered cards, progressively
  // revealing journey nodes, the self-drawing path). Honours
  // prefers-reduced-motion and degrades to "everything visible" without IO.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".lp-reveal, .lp-anim"));
    if (els.length === 0) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          // Reveal when it enters, or if a fast scroll jumped it above the
          // viewport (top < 0) so content can never stay stuck hidden.
          if (e.isIntersecting || e.boundingClientRect.top < 0) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Signed-in users go straight to their dashboard; the landing is for visitors.
  if (!loading && user && role) {
    return <Navigate to={role === "teacher" ? "/teacher" : "/student"} replace />;
  }

  return (
    <div className="lp">
      <Seo
        title="Yves Trionnaire — Private French Lessons Online"
        description="Book private online French lessons with Yves Trionnaire, DAEFLE certified native French teacher. 5.0 rating, 9,000+ lessons taught."
        path="/"
      />
      <style>{LP_CSS}</style>

      <div className="lp-wrap">
        {/* Nav */}
        <LandingNav onHome />

        {/* Hero */}
        <header className="lp-hero" id="home">
          <div className="lp-hero-copy">
            <span className="lp-eyebrow">Native French teacher · DAEFLE certified</span>
            <h1>Learn French the <span className="hl">clear</span> way.</h1>
            <p className="lp-lead">
              Private online lessons for beginners, professionals, and long-term learners.
              Book, pay, and start speaking — in minutes.
            </p>
            <div className="lp-cta-row">
              <Link to="/auth" className="lp-btn lp-btn-primary">Start learning →</Link>
              <a href="#pricing" className="lp-btn lp-btn-ghost">See pricing</a>
            </div>
          </div>
          <div className="lp-media">
            <img src={heroPhoto} alt="Yves Trionnaire, native French teacher" />
            <span className="lp-media-tag">Native French teacher</span>
            <div className="lp-media-badge">
              <b>5.0</b>
              <span><span className="lp-star">★</span> average<br />rating</span>
            </div>
          </div>
        </header>
      </div>

      {/* Stat strip (full-bleed borders, centred content) */}
      <div className="lp-wrap">
        <div className="lp-stats lp-reveal">
          {STATS.map((s) => (
            <div className="lp-stat" key={s.label}>
              <b>{s.value}</b>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Why Yves — 2×2 icon feature grid (Langu-inspired) — navy band */}
      <div className="lp-band-dark">
        <div className="lp-wrap">
          <section id="why" className="lp-section lp-reveal">
            <div className="lp-sec-head">
              <span className="lp-eyebrow">Why learn with Yves</span>
              <h2>Everything you need to actually progress.</h2>
            </div>
            <div className="lp-features">
              {FEATURES.map(({ Icon, title, body }, i) => (
                <div className="lp-feature lp-anim" key={title} style={{ "--d": `${i * 110}ms` } as CSSProperties}>
                  <div className="lp-feature-ic" aria-hidden="true"><Icon size={26} strokeWidth={2} /></div>
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Who it's for — winding journey path (Langu-inspired) */}
      <div className="lp-wrap">
        <section id="whofor" className="lp-section lp-reveal">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">Who it's for</span>
            <h2>Built for adults and kids who want to actually speak.</h2>
          </div>
          <div className="lp-journey lp-anim">
            <svg className="lp-journey-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M 8 9 C 45 11, 55 17, 55 25 C 55 35, 8 35, 8 44 C 8 54, 55 54, 55 63 C 55 73, 8 73, 8 82 C 8 89, 30 90, 45 91" />
            </svg>
            {WHO_FOR.map(({ Icon, title, body }, i) => (
              <div className={`lp-jnode lp-jnode-${i + 1} lp-anim`} key={title}>
                <div className="lp-jblob" aria-hidden="true"><Icon size={30} strokeWidth={1.8} /></div>
                <div className="lp-jtext">
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* How it works — navy band */}
      <div className="lp-band-dark">
        <div className="lp-wrap">
          <section id="how" className="lp-section lp-reveal">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">How it works</span>
            <h2>Four simple steps to your first lesson.</h2>
          </div>
          <div className="lp-steps">
            {STEPS.map((s, i) => (
              <div className="lp-step lp-anim" key={s.n} style={{ "--d": `${i * 110}ms` } as CSSProperties}>
                <div className="lp-num">{s.n}</div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
          </section>
        </div>
      </div>

      {/* Pricing + About — warm-white canvas */}
      <div className="lp-wrap">
        {/* Pricing */}
        <section id="pricing" className="lp-section lp-reveal">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">Pricing</span>
            <h2>60 minutes, {formatPrice("single", 2000, currency)}. Save as you commit.</h2>
            <div className="lp-cur" role="group" aria-label="Currency">
              {(["USD", "EUR"] as Currency[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={currency === c}
                  onClick={() => setCurrency(c)}
                >
                  {c === "USD" ? "$ USD" : "€ EUR"}
                </button>
              ))}
            </div>
          </div>
          <div className="lp-price-grid">
            {PACKAGES.map((pkg) => {
              // Prices in the chosen currency. Savings are measured against the
              // single-lesson price in that same currency, so the % is consistent.
              const basePerLesson = priceFor("single", 2000, currency);
              const total = priceFor(pkg.slug, pkg.priceUsd * 100, currency);
              const perLesson = total / pkg.lessons;
              const subtotal = pkg.lessons * basePerLesson;
              const discountPct = subtotal > 0 ? Math.round(((subtotal - total) / subtotal) * 100) : 0;
              const sym = currency === "EUR" ? "€" : "$";
              return (
                <div className={`lp-plan${pkg.highlight ? " feat" : ""}`} key={pkg.slug}>
                  {pkg.highlight && <div className="lp-plan-tag">Most popular</div>}
                  <div className="lp-plan-n">{pkg.lessons} {pkg.lessons === 1 ? "lesson" : "lessons"}</div>
                  <div className="lp-plan-price">{sym}{total % 1 === 0 ? total.toFixed(0) : total.toFixed(2)}</div>
                  <div className="lp-plan-per">{sym}{perLesson.toFixed(perLesson % 1 === 0 ? 0 : 2)} / lesson</div>
                  {discountPct > 0 && <div className="lp-plan-save">Save {discountPct}%</div>}
                  <Link to="/auth" className="lp-plan-buy">Choose</Link>
                </div>
              );
            })}
          </div>
          <p className="lp-fineprint">
            Each lesson lasts 60 minutes. Prices shown in {currency === "EUR" ? "euros" : "US dollars"} — create your
            account to pay securely with PayPal or Wise{currency === "EUR" ? ", in euros" : ""}. Your lessons appear instantly.
          </p>
        </section>

        {/* Availability note + talk-to-Yves directly (email, not the calendar) */}
        <section id="talk" className="lp-section lp-reveal">
          <div className="lp-talk">
            <div className="lp-talk-card">
              <span className="lp-eyebrow">When I teach</span>
              <h3>Every day, 5:00&nbsp;AM&nbsp;–&nbsp;6:00&nbsp;PM</h3>
              <p>
                I teach seven days a week, Monday to Sunday, from 5:00&nbsp;AM to
                6:00&nbsp;PM PET (GMT-5). When you book, the calendar shows these
                hours in your own time zone automatically — so you always pick a slot
                that works for you.
              </p>
            </div>
            <div className="lp-talk-card lp-talk-card-accent">
              <span className="lp-eyebrow">Want something different?</span>
              <h3>Just send me an email</h3>
              <p>
                The calendar is set up for standard 60-minute lessons. If you'd prefer
                something else — a longer 2-hour session, or a short 30-minute call to
                meet me and find your level before you commit — email me and we'll
                arrange it together.
              </p>
              <a
                href="mailto:yvestrionnaire@gmail.com?subject=Question%20about%20French%20lessons"
                className="lp-btn lp-btn-primary"
              >
                Email Yves →
              </a>
            </div>
          </div>
        </section>

        {/* About — shared block (identical on the /about page) */}
        <section id="about" className="lp-section lp-section-tight lp-reveal">
          <LandingAbout />
        </section>
      </div>

      {/* Reviews — navy band */}
      <div className="lp-band-dark">
        <div className="lp-wrap">
          <section id="reviews" className="lp-section lp-reveal">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">Reviews</span>
            <h2>What my students say.</h2>
          </div>
          <LandingReviews />
          </section>
        </div>
      </div>

      {/* FAQ + final CTA + footer — warm-white canvas */}
      <div className="lp-wrap">
        {/* FAQ */}
        <section id="faq" className="lp-section lp-reveal">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">FAQ</span>
            <h2>Questions, answered.</h2>
          </div>
          <div className="lp-faq">
            {FAQS.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="lp-section lp-reveal">
          <div className="lp-final">
            <h2>Ready to start?</h2>
            <p>Create your free account, pick a package, and book your first lesson — all in a few minutes.</p>
            <Link to="/auth" className="lp-btn lp-btn-primary">Get started →</Link>
          </div>
        </section>

        {/* Footer */}
        <LandingFooter />
      </div>
    </div>
  );
}

/* Landing-only styles. Scoped under `.lp` so they never affect the dashboards,
   which keep the app's standard theme. Light mode only, matching the rest of the
   site (dark mode is intentionally disabled app-wide). */
export const LP_CSS = `
.lp {
  /* Palette adapted from francaissansfautes.fr: navy ink, warm-white canvas.
     Green is the primary action colour, red the single highlight accent. The
     page alternates between this warm-white canvas and full-width navy bands
     (.lp-band-dark) to divide it into clear categories. */
  --bg: #fcfcfa; --surface: #ffffff; --ink: #1d3557; --ink-2: #4a5a78;
  --ink-3: #8794ab; --line: #e5e8ef; --brand: #1fa10e; --brand-deep: #178a0a;
  --brand-wash: #e9f6e7; --accent: #e63946; --lp-radius: 18px;
  background: var(--bg); color: var(--ink); line-height: 1.55;
}
.lp-wrap { max-width: 1080px; margin: 0 auto; padding: 0 28px; }
.lp .lp-eyebrow { font-size: 12px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }

.lp-nav { display: flex; align-items: center; justify-content: space-between; padding: 22px 0; }
.lp-logo { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 17px; letter-spacing: -0.01em; color: var(--ink); text-decoration: none; }
.lp-mark { width: 30px; height: 30px; border-radius: 50%; background: var(--ink); color: #fff; display: grid; place-items: center; font-weight: 800; }
.lp-navlinks { display: flex; align-items: center; gap: 28px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
.lp-navlinks a { color: inherit; text-decoration: none; transition: color .15s; }
.lp-navlinks a:hover { color: var(--ink); }
.lp-btn { display: inline-flex; align-items: center; gap: 8px; border-radius: 999px; font-weight: 700; font-size: 14px; padding: 11px 22px; text-decoration: none; border: none; cursor: pointer; transition: opacity .15s, background .15s; }
.lp-btn-primary, .lp-navlinks a.lp-btn-primary { background: var(--brand); color: #fff; }
.lp-btn-primary:hover, .lp-navlinks a.lp-btn-primary:hover { background: var(--brand-deep); color: #fff; }
.lp-btn-navy, .lp-navlinks a.lp-btn-navy { background: var(--ink); color: #fff; }
.lp-btn-navy:hover, .lp-navlinks a.lp-btn-navy:hover { background: #16293f; color: #fff; }
.lp-btn-ghost { background: transparent; color: var(--ink); border: 1.5px solid var(--line); }
.lp-btn-ghost:hover { border-color: var(--ink-3); }

.lp-hero { padding: 48px 0 20px; display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 48px; align-items: center; }
.lp-hero h1 { font-size: clamp(42px, 6.2vw, 72px); line-height: 1.02; letter-spacing: -0.035em; font-weight: 800; color: var(--ink); }
.lp-hero h1 .hl { color: var(--accent); }
.lp-lead { margin-top: 22px; font-size: 18px; color: var(--ink-2); max-width: 34ch; }
.lp-cta-row { margin-top: 30px; display: flex; gap: 12px; flex-wrap: wrap; }

.lp-media { aspect-ratio: 4/5; border-radius: 24px; border: 1px solid var(--line); position: relative; overflow: hidden; background: var(--brand-wash); }
.lp-media img { width: 100%; height: 100%; object-fit: cover; object-position: center top; display: block; }
.lp-media-tag { position: absolute; top: 14px; left: 14px; z-index: 2; font-size: 11px; font-weight: 700; letter-spacing: .03em; color: #fff; background: rgba(0,0,0,0.42); padding: 5px 11px; border-radius: 999px; }
.lp-media-badge { position: absolute; left: 14px; bottom: 14px; z-index: 3; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 9px 13px; display: flex; align-items: center; gap: 9px; }
.lp-media-badge b { font-size: 19px; letter-spacing: -0.02em; color: var(--ink); }
.lp-media-badge span { font-size: 11px; color: var(--ink-3); line-height: 1.15; }

.lp-stats { margin-top: 36px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); display: grid; grid-template-columns: repeat(4, 1fr); }
.lp-stat { padding: 26px 20px; border-right: 1px solid var(--line); }
.lp-stat:last-child { border-right: none; }
.lp-stat b { display: block; font-size: 30px; font-weight: 800; letter-spacing: -0.03em; color: var(--ink); }
.lp-stat span { font-size: 13px; color: var(--ink-3); }

.lp-section { padding: 72px 0; }
.lp-section-tight { padding-top: 0; }

/* Full-width navy bands break the page into categories. Light-on-navy token
   overrides so eyebrows, cards, borders and badges all read on the dark band. */
.lp-band-dark {
  background: #1d3557;
  --ink: #f4f7fb; --ink-2: #c6d2e6; --ink-3: #9fb0cd;
  --surface: #24406a; --line: #34527e;
  --brand-deep: #7fe089; --brand-wash: rgba(127,224,137,0.14);
}

/* Scroll-reveal: each section fades and rises as it enters the viewport. */
.lp-reveal { opacity: 0; transform: translateY(26px); transition: opacity .6s ease, transform .6s cubic-bezier(.22,.61,.36,1); will-change: opacity, transform; }
.lp-reveal.is-visible { opacity: 1; transform: none; }

/* Entrance animations (driven by .lp-anim gaining .is-visible on scroll):
   feature + step cards slide in from the left with a per-card stagger (--d);
   journey nodes reveal progressively as you scroll, sliding in toward the path;
   the dashed path draws itself top-to-bottom when the journey enters view. */
.lp-feature, .lp-step { opacity: 0; transform: translateX(-34px); transition: opacity .5s ease var(--d, 0ms), transform .6s cubic-bezier(.22,.61,.36,1) var(--d, 0ms); will-change: opacity, transform; }
.lp-feature.is-visible, .lp-step.is-visible { opacity: 1; transform: none; }
.lp-jnode { opacity: 0; transition: opacity .6s ease, transform .65s cubic-bezier(.22,.61,.36,1); will-change: opacity, transform; }
.lp-jnode-1, .lp-jnode-3, .lp-jnode-5 { transform: translateX(-36px) scale(.96); }
.lp-jnode-2, .lp-jnode-4 { transform: translateX(36px) scale(.96); }
.lp-jnode.is-visible { opacity: 1; transform: none; }
.lp-journey-path { clip-path: inset(0 0 100% 0); transition: clip-path 1.9s ease; }
.lp-journey.is-visible .lp-journey-path { clip-path: inset(0 0 0 0); }

@media (prefers-reduced-motion: reduce) {
  .lp-reveal, .lp-feature, .lp-step, .lp-jnode { opacity: 1; transform: none; transition: none; }
  .lp-journey-path { clip-path: none; transition: none; }
}
.lp-sec-head { max-width: 44ch; margin-bottom: 40px; }
.lp-sec-head h2 { font-size: clamp(30px, 4vw, 44px); line-height: 1.08; letter-spacing: -0.03em; font-weight: 800; margin-top: 12px; color: var(--ink); }

/* Who it's for */
.lp-whofor { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.lp-whofor-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--lp-radius); padding: 28px 24px; position: relative; }
.lp-whofor-card::before { content: ""; display: block; width: 34px; height: 3px; border-radius: 999px; background: var(--accent); margin-bottom: 16px; }
.lp-whofor-card h3 { font-size: 18px; font-weight: 700; letter-spacing: -0.01em; color: var(--ink); margin-bottom: 8px; }
.lp-whofor-card p { font-size: 14.5px; color: var(--ink-2); }

/* Why-Yves feature grid — icon + copy, 2×2 (Langu-inspired) */
.lp-features { display: grid; grid-template-columns: 1fr 1fr; gap: 34px 48px; }
.lp-feature { display: flex; gap: 18px; align-items: flex-start; }
.lp-feature-ic { flex-shrink: 0; width: 56px; height: 56px; border-radius: 16px; background: var(--brand-wash); color: var(--brand-deep); display: grid; place-items: center; }
.lp-feature h3 { font-size: 19px; font-weight: 700; letter-spacing: -0.01em; color: var(--ink); margin-bottom: 6px; }
.lp-feature p { font-size: 14.5px; color: var(--ink-2); }

/* Who it's for — winding journey path with alternating nodes (Langu-inspired) */
.lp-journey { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 52px 64px; }
.lp-journey-path { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; fill: none; stroke: var(--brand); stroke-width: 2.5; stroke-dasharray: 2 9; stroke-linecap: round; opacity: 0.45; vector-effect: non-scaling-stroke; }
.lp-jnode { position: relative; z-index: 1; display: flex; gap: 20px; align-items: flex-start; }
.lp-jnode-1 { grid-column: 1; grid-row: 1; }
.lp-jnode-2 { grid-column: 2; grid-row: 2; }
.lp-jnode-3 { grid-column: 1; grid-row: 3; }
.lp-jnode-4 { grid-column: 2; grid-row: 4; }
.lp-jnode-5 { grid-column: 1; grid-row: 5; }
.lp-jblob { flex-shrink: 0; width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; background: var(--brand-wash); color: var(--brand-deep); border: 1px solid #cfe9c9; }
.lp-jnode-2 .lp-jblob, .lp-jnode-4 .lp-jblob { background: #eef2f9; color: #2e5c93; border-color: #d4def0; }
.lp-jtext h3 { font-size: 19px; font-weight: 700; letter-spacing: -0.01em; color: var(--ink); margin-bottom: 6px; }
.lp-jtext p { font-size: 14.5px; color: var(--ink-2); }

/* FAQ — native <details> accordion */
.lp-faq { display: grid; gap: 12px; max-width: 760px; }
.lp-faq details { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 0 22px; transition: border-color .15s; }
.lp-faq details[open] { border-color: var(--ink-3); }
.lp-faq summary { list-style: none; cursor: pointer; padding: 18px 0; font-weight: 700; font-size: 16px; color: var(--ink); display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.lp-faq summary::-webkit-details-marker { display: none; }
.lp-faq summary::after { content: "+"; font-size: 24px; font-weight: 400; line-height: 1; color: var(--brand); flex-shrink: 0; }
.lp-faq details[open] summary { color: var(--brand-deep); }
.lp-faq details[open] summary::after { content: "\\2013"; }
.lp-faq p { margin: 0 0 18px; font-size: 14.5px; color: var(--ink-2); line-height: 1.55; max-width: 64ch; }

.lp-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
.lp-step { background: var(--surface); border: 1px solid var(--line); border-radius: var(--lp-radius); padding: 28px 24px; }
.lp-num { font-size: 13px; font-weight: 800; letter-spacing: 0.1em; color: var(--brand-deep); }
.lp-step h3 { font-size: 19px; font-weight: 700; letter-spacing: -0.01em; margin: 14px 0 8px; color: var(--ink); }
.lp-step p { font-size: 14.5px; color: var(--ink-2); }

.lp-cur { display: inline-flex; gap: 4px; margin-top: 18px; border: 1px solid var(--line); border-radius: 10px; padding: 4px; background: var(--surface); }
.lp-cur button { border: 0; background: transparent; padding: 7px 16px; border-radius: 7px; font-size: 14px; font-weight: 700; color: var(--ink-3); cursor: pointer; transition: all 0.15s; }
.lp-cur button:hover { color: var(--ink); }
.lp-cur button[aria-pressed="true"] { background: var(--ink); color: #fff; }

.lp-price-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.lp-plan { background: var(--surface); border: 1px solid var(--line); border-radius: var(--lp-radius); padding: 26px 22px; display: flex; flex-direction: column; gap: 6px; }
.lp-plan.feat { border: 2px solid var(--brand); position: relative; }
.lp-plan-tag { position: absolute; top: -11px; left: 22px; background: var(--accent); color: #fff; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; padding: 4px 12px; border-radius: 999px; }
.lp-plan-n { font-size: 15px; font-weight: 700; color: var(--ink); }
.lp-plan-price { font-size: 34px; font-weight: 800; letter-spacing: -0.03em; margin-top: 6px; color: var(--ink); }
.lp-plan-per { font-size: 13px; color: var(--ink-3); }
.lp-plan-save { align-self: flex-start; margin-top: 8px; font-size: 12px; font-weight: 700; color: var(--brand-deep); background: var(--brand-wash); padding: 3px 10px; border-radius: 999px; }
.lp-plan-buy { margin-top: 16px; text-align: center; border-radius: 10px; padding: 11px; font-weight: 700; font-size: 14px; background: var(--ink); color: var(--bg); text-decoration: none; transition: opacity .15s; }
.lp-plan-buy:hover { opacity: .9; }
.lp-plan.feat .lp-plan-buy { background: var(--brand); color: #fff; }
.lp-fineprint { margin-top: 22px; font-size: 13px; color: var(--ink-3); max-width: 52ch; }

/* Availability note + talk-to-Yves — two side-by-side cards */
.lp-talk { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.lp-talk-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--lp-radius); padding: 32px 28px; }
.lp-talk-card h3 { font-size: 23px; font-weight: 800; letter-spacing: -0.02em; color: var(--ink); margin: 10px 0 12px; }
.lp-talk-card p { font-size: 14.5px; color: var(--ink-2); max-width: 46ch; }
.lp-talk-card-accent { background: var(--brand-wash); border-color: #cfe9c9; }
.lp-talk-card-accent .lp-btn { margin-top: 20px; }

.lp-about { background: var(--surface); border: 1px solid var(--line); border-radius: 28px; padding: 48px; max-width: 760px; margin: 0 auto; text-align: center; }
.lp-about-avatar { display: block; width: 96px; height: 96px; margin: 0 auto 18px; border-radius: 999px; object-fit: cover; object-position: center top; border: 3px solid var(--surface); box-shadow: 0 6px 22px rgba(29,53,87,0.16); }
.lp-about-h { font-size: 32px; font-weight: 800; letter-spacing: -0.03em; margin-top: 12px; color: var(--ink); }
.lp-about p { margin: 16px auto 0; color: var(--ink-2); font-size: 16px; max-width: 58ch; }
.lp-about-badges { list-style: none; padding: 0; margin: 22px auto 0; display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
.lp-about-badge { display: inline-flex; align-items: center; gap: 7px; background: var(--brand-wash); color: var(--brand-deep); border: 1px solid #cfe9c9; border-radius: 999px; padding: 8px 15px; font-size: 13px; font-weight: 700; }
.lp-about-video { display: block; width: 100%; max-width: 620px; margin: 26px auto 0; border-radius: 18px; border: 1px solid var(--line); background: #000; aspect-ratio: 16 / 9; object-fit: cover; }
.lp-about-trust { display: inline-flex; align-items: center; gap: 10px; margin: 20px auto 0; padding: 9px 16px; background: #fff; border: 1px solid var(--line); border-radius: 999px; }
.lp-about-stars { color: #f5a623; font-size: 15px; letter-spacing: 1px; }
.lp-about-trust-text { color: var(--ink-2); font-size: 13px; font-weight: 600; }
.lp-about-actions { display: flex; flex-direction: column; align-items: center; gap: 14px; margin-top: 26px; }
.lp-about-link { display: inline-block; font-size: 14px; font-weight: 700; color: var(--brand-deep); text-decoration: none; }
.lp-about-link:hover { text-decoration: underline; }

/* reviews */
.lp-rating-line { display: flex; align-items: center; gap: 12px; margin-bottom: 26px; font-size: 14px; color: var(--ink-3); }
.lp-rating-badge { display: inline-flex; align-items: center; background: var(--brand-wash); color: var(--brand-deep); font-weight: 800; font-size: 14px; padding: 4px 12px; border-radius: 999px; }
.lp-reviews { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.lp-review { background: var(--surface); border: 1px solid var(--line); border-radius: var(--lp-radius); padding: 22px 20px; margin: 0; }
.lp-stars { color: var(--accent); font-size: 13px; letter-spacing: 2px; }
.lp .lp-star { color: var(--accent); }
.lp-review blockquote { margin: 10px 0 14px; font-size: 14.5px; color: var(--ink-2); line-height: 1.5; }
.lp-review figcaption { font-size: 13px; font-weight: 700; color: var(--ink); }
.lp-reviews-more { margin-top: 28px; display: flex; justify-content: center; }

.lp-final { text-align: center; background: var(--ink); color: var(--bg); border-radius: 28px; padding: 60px 28px; }
.lp-final h2 { font-size: clamp(30px, 5vw, 50px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.05; color: var(--bg); }
.lp-final p { margin: 16px auto 28px; max-width: 42ch; opacity: 0.85; font-size: 16px; }

.lp-footer { padding: 36px 0 56px; color: var(--ink-3); font-size: 13px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.lp-footer-right { display: flex; gap: 16px; align-items: center; }
.lp-footer a { color: var(--brand-deep); text-decoration: none; font-weight: 600; }

@media (max-width: 760px) {
  .lp-hero { grid-template-columns: 1fr; gap: 28px; padding-top: 24px; }
  .lp-media { aspect-ratio: 4/3; }
  .lp-stats { grid-template-columns: repeat(2, 1fr); }
  .lp-stat:nth-child(2) { border-right: none; }
  .lp-stat:nth-child(1), .lp-stat:nth-child(2) { border-bottom: 1px solid var(--line); }
  .lp-section { padding: 48px 0; }
  .lp-steps, .lp-price-grid, .lp-reviews, .lp-features, .lp-journey, .lp-talk { grid-template-columns: 1fr; }
  .lp-journey { gap: 28px; }
  .lp-jnode-1, .lp-jnode-2, .lp-jnode-3, .lp-jnode-4, .lp-jnode-5 { grid-column: 1; grid-row: auto; }
  .lp-journey-path { display: none; }
  .lp-about { padding: 28px; }
  .lp-navlinks a:not(.lp-btn) { display: none; }
}

@media (max-width: 1024px) and (min-width: 761px) {
  .lp-steps { grid-template-columns: repeat(2, 1fr); }
}
`;
