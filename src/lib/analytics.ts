const MEASUREMENT_ID = "G-D49EQQQYTJ";
const CONSENT_KEY = "analytics-consent";

export type Consent = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

let started = false;

// gtag.js ignores plain arrays, so the arguments object itself has to be queued.
function gtag(..._args: unknown[]): void {
  (window.dataLayer ??= []).push(arguments);
}

export function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(consent: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
}

/** Loads Google Analytics. Call only after the visitor has agreed. */
export function startAnalytics(): void {
  if (started || process.env.NODE_ENV !== "production") return;
  started = true;
  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.append(script);
}

/** Carries no report data, so nothing from the Strava export leaves the browser. */
export function trackVideoMade(): void {
  if (started) gtag("event", "video_made");
}

/** Forgets the choice and reloads, because a loaded gtag.js can't be removed from the page. */
export function resetConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Nothing was stored.
  }
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0];
    if (name.startsWith("_ga")) document.cookie = `${name}=; Max-Age=0; path=/; domain=${location.hostname}`;
  }
  location.reload();
}
