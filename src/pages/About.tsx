import { Seo } from "@/components/Seo";
import {
  LandingNav,
  LandingFooter,
  LandingAbout,
  LandingReviews,
} from "@/components/landing/SiteChrome";
import { LP_CSS } from "./Landing";

/**
 * Standalone /about page — reachable from the student dashboard (signed-in users
 * can't see the public home page, which redirects them to their dashboard). It
 * reuses the home page's chrome, About block and reviews, so the two match.
 */
export default function About() {
  return (
    <div className="lp">
      <Seo
        title="About Yves Trionnaire — DAEFLE Certified French Teacher"
        description="Meet Yves, your DAEFLE certified native French teacher. 10+ years teaching, 5.0 rating from 9,000+ lessons. Learn his method, background, and student reviews."
        path="/about"
      />
      <style>{LP_CSS}</style>

      <div className="lp-wrap">
        <LandingNav showSections={false} />
        <main className="lp-section lp-section-tight">
          <LandingAbout />
        </main>
      </div>

      {/* Reviews — navy band, matching the home page */}
      <div className="lp-band-dark">
        <div className="lp-wrap">
          <section id="reviews" className="lp-section">
            <div className="lp-sec-head">
              <span className="lp-eyebrow">Reviews</span>
              <h2>What my students say.</h2>
            </div>
            <LandingReviews />
          </section>
        </div>
      </div>

      <div className="lp-wrap">
        <LandingFooter />
      </div>
    </div>
  );
}
