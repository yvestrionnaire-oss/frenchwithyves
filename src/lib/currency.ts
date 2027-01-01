// Site-wide currency preference (USD / EUR), shared across the homepage and the
// dashboard. Backed by a tiny external store so any component can read it and
// re-render when it changes — no provider needed — and it stays in sync across
// tabs via the `storage` event.
//
// Euro prices are FIXED (not live-converted), set with Yves, so the number a
// student sees is stable and matches what PayPal actually charges. The same
// fixed prices drive PayPal, the homepage, and the Wise bank-transfer panel, so
// every path shows the same euro amount.
import { useSyncExternalStore } from "react";

export type Currency = "USD" | "EUR";

export const CURRENCY_SYMBOL: Record<Currency, string> = { USD: "$", EUR: "€" };

// Fixed euro price per package slug (confirmed with Yves). Mirrors the server's
// own map in the paypal-create-order / paypal-capture-order edge functions —
// keep the two in sync.
export const PRICE_EUR: Record<string, number> = {
  single: 19,
  pack5: 89,
  pack10: 179,
  pack20: 349,
};

const KEY = "fwy.currency";
const listeners = new Set<() => void>();

function read(): Currency {
  if (typeof window === "undefined") return "USD";
  return window.localStorage.getItem(KEY) === "EUR" ? "EUR" : "USD";
}

let current: Currency = read();

export function setCurrency(c: Currency) {
  current = c;
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, c);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      current = read();
      cb();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** Reactive currency hook. Returns the current currency and a setter. */
export function useCurrency(): { currency: Currency; setCurrency: (c: Currency) => void } {
  const currency = useSyncExternalStore(subscribe, () => current, () => "USD" as Currency);
  return { currency, setCurrency };
}

/** Numeric price of a package in the given currency. */
export function priceFor(slug: string, usdCents: number, currency: Currency): number {
  if (currency === "EUR") {
    // Fall back to a rough conversion only if a slug is somehow missing a fixed
    // euro price (shouldn't happen for the live packages).
    return PRICE_EUR[slug] ?? Math.round((usdCents / 100) * 0.92);
  }
  return usdCents / 100;
}

/** Formatted price, e.g. "$20" or "€19" (no trailing .00 for whole amounts). */
export function formatPrice(slug: string, usdCents: number, currency: Currency): string {
  const v = priceFor(slug, usdCents, currency);
  const num = v % 1 === 0 ? v.toFixed(0) : v.toFixed(2);
  return `${CURRENCY_SYMBOL[currency]}${num}`;
}
