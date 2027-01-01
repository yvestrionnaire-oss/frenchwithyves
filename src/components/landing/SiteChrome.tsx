import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import heroPhoto from "@/assets/yves-hero.jpg";
import { REVIEWS_UNIQUE } from "@/components/sections/ProfileSections";

/**
 * Shared top navigation + footer for the public marketing surface (the Landing
 * page and the About page), so both pages carry the exact same site chrome.
 *
 * `onHome` controls whether the section links are in-page anchors (on the
 * landing page) or links back to the home page's sections (from other pages
 * such as /about).
 */
export function LandingNav({ onHome = false, showSections = true }: { onHome?: boolean; showSections?: boolean }) {
  const { user, role } = useAuth();
  const sec = (id: string) => (onHome ? `#${id}` : `/#${id}`);
  const dashHref = role === "teacher" ? "/teacher" : "/student";
  return (
    <nav className="lp-nav">
      <a href={onHome ? "#home" : "/"} className="lp-logo" aria-label="French with Yves — home">
        <span className="lp-mark">Y</span> French with Yves
      </a>
      <div className="lp-navlinks">
        {showSections && (
          <>
            <a href={sec("about")}>About</a>
            <a href={sec("how")}>How it works</a>
            <a href={sec("pricing")}>Pricing</a>
            <a href={sec("faq")}>FAQ</a>
          </>
        )}
        {user ? (
          <Link to={dashHref} className="lp-btn lp-btn-primary">Dashboard</Link>
        ) : (
          <>
            <Link to="/auth?mode=signin" className="lp-btn lp-btn-ghost">Sign in</Link>
            <Link to="/auth" className="lp-btn lp-btn-navy">Get started</Link>
          </>
        )}
      </div>
    </nav>
  );
}

/**
 * The "About Yves" block, in the landing design system (`.lp-about`). Rendered
 * both inside the home page's #about section and on the standalone /about page,
 * from this one source so the two can never look different. The call-to-action
 * adapts: logged-out visitors are sent to sign-up, signed-in users to booking.
 */
export function LandingAbout() {
  const { user, role } = useAuth();
  const ctaTo = user ? (role === "teacher" ? "/teacher" : "/book") : "/auth";
  const ctaLabel = user ? "Book a lesson →" : "Book your first lesson →";
  return (
    <div className="lp-about">
      <img src={heroPhoto} alt="Yves, your French teacher" className="lp-about-avatar" />
      <span className="lp-eyebrow">About</span>
      <h2 className="lp-about-h">Bonjour, I'm Yves.</h2>
      <p>
        A native French teacher from France, DAEFLE certified by the Alliance Française,
        with 10+ years and thousands of lessons taught. My approach is practical and conversational —
        you speak real French from day one, whether your goal is travel, work, exams, or fluency.
      </p>
      <ul className="lp-about-badges">
        <li className="lp-about-badge">🇫🇷 Native from France</li>
        <li className="lp-about-badge">DAEFLE · Alliance Française</li>
        <li className="lp-about-badge">10+ years teaching</li>
        <li className="lp-about-badge">A1–C2 · all levels</li>
      </ul>
      <div className="lp-about-trust">
        <span className="lp-about-stars">★★★★★</span>
        <span className="lp-about-trust-text">5.0 average from 3,500+ reviews by 500+ students</span>
      </div>
      <video
        className="lp-about-video"
        controls
        playsInline
        preload="metadata"
        poster="/yves-about-poster.jpg"
      >
        <source src="/yves-about.mp4" type="video/mp4" />
        Your browser doesn't support embedded video.
      </video>
      <div className="lp-about-actions">
        <Link to={ctaTo} className="lp-btn lp-btn-primary">{ctaLabel}</Link>
        <a href="mailto:yvestrionnaire@gmail.com?subject=Question%20about%20French%20lessons" className="lp-about-link">
          A question before booking? Email me →
        </a>
      </div>
    </div>
  );
}

/**
 * Student reviews grid (`.lp-reviews`) with a "load more" control. Shared by the
 * home page and the /about page, reading the deduplicated REVIEWS_UNIQUE so no
 * student appears twice on either page.
 */
export function LandingReviews({ initial = 9, step = 9 }: { initial?: number; step?: number }) {
  const [shown, setShown] = useState(initial);
  return (
    <>
      <div className="lp-rating-line">
        <span className="lp-rating-badge">5.0 <span className="lp-star">★</span></span>
        <span>Based on 3,500+ reviews from 500+ students</span>
      </div>
      <div className="lp-reviews">
        {REVIEWS_UNIQUE.slice(0, shown).map(([name, quote], i) => (
          <figure className="lp-review" key={`${name}-${i}`}>
            <div className="lp-stars" aria-label="5 out of 5 stars">★★★★★</div>
            <blockquote>"{quote}"</blockquote>
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>
      {shown < REVIEWS_UNIQUE.length && (
        <div className="lp-reviews-more">
          <button type="button" onClick={() => setShown((n) => n + step)} className="lp-btn lp-btn-ghost">
            Load more reviews
          </button>
        </div>
      )}
    </>
  );
}

export function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div>© {new Date().getFullYear()} Yves Trionnaire — Private French lessons.</div>
      <div className="lp-footer-right">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/refunds">Refunds</Link>
        <a href="mailto:yvestrionnaire@gmail.com?subject=Question%20about%20French%20lessons">Email</a>
      </div>
    </footer>
  );
}
