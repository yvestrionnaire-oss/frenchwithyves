// Google Ads tag (gtag.js). Loads only when VITE_GADS_ID is set, so local dev
// and preview builds send nothing.
//
//   VITE_GADS_ID=AW-XXXXXXXXXX
//   VITE_GADS_TRIAL_LABEL=AbCdEfGhIjk      (conversion label for "Trial request")

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const ADS_ID = import.meta.env.VITE_GADS_ID as string | undefined;
const TRIAL_LABEL = import.meta.env.VITE_GADS_TRIAL_LABEL as string | undefined;

export function initAnalytics() {
  if (!ADS_ID || window.gtag) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ADS_ID)}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", ADS_ID);
}

/** Fire the Google Ads "Trial request" conversion. Safe no-op when not configured. */
export function trackTrialConversion(email?: string) {
  if (!ADS_ID || !TRIAL_LABEL || !window.gtag) return;
  // Enhanced conversions: Google hashes the email client-side before sending.
  if (email) window.gtag("set", "user_data", { email });
  window.gtag("event", "conversion", { send_to: `${ADS_ID}/${TRIAL_LABEL}` });
}
