// First-touch marketing attribution. Captures UTM params + Google Ads gclid from
// the URL the visitor first lands on, keeps them for 90 days, and hands them to
// the lead form so every lead records which ad/keyword produced it.

const KEY = "fwy_attribution";
const TTL_MS = 90 * 24 * 3600 * 1000;
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"] as const;

export type Attribution = Partial<Record<(typeof PARAMS)[number] | "landing_path" | "referrer", string>>;

function read(): (Attribution & { ts?: number }) | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v.ts === "number" && Date.now() - v.ts < TTL_MS ? v : null;
  } catch {
    return null;
  }
}

// In-memory copy so attribution still works when storage is blocked.
let memory: Attribution | null = null;

/** Call once on app load. Only overwrites stored data when the URL carries new ad params. */
export function captureAttribution() {
  const url = new URL(window.location.href);
  const fromUrl: Attribution = {};
  for (const p of PARAMS) {
    const v = url.searchParams.get(p);
    if (v) fromUrl[p] = v.slice(0, 200);
  }
  const hasAdParams = Object.keys(fromUrl).length > 0;
  const existing = read();
  if (existing && !hasAdParams) {
    memory = existing;
    return;
  }
  const ext = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : "";
  memory = {
    ...fromUrl,
    landing_path: (url.pathname + url.search).slice(0, 500),
    ...(ext ? { referrer: ext.slice(0, 500) } : {}),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...memory, ts: Date.now() }));
  } catch {
    /* storage unavailable — memory copy still used for this visit */
  }
}

export function getAttribution(): Attribution {
  const stored: Attribution & { ts?: number } = read() ?? memory ?? {};
  const { ts: _ts, ...rest } = stored;
  return rest;
}
