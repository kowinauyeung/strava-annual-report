"use client";

import { useEffect, useState } from "react";
import { readConsent, saveConsent, startAnalytics, type Consent } from "@/lib/analytics";

export function ConsentBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const consent = readConsent();
    if (consent === "granted") startAnalytics();
    setOpen(consent === null);
  }, []);

  const choose = (consent: Consent) => {
    saveConsent(consent);
    if (consent === "granted") startAnalytics();
    setOpen(false);
  };

  if (!open) return null;
  return (
    <section
      aria-label="Analytics cookies"
      className="sticky bottom-0 z-10 border-t-2 border-ink bg-white px-5 py-4 text-ink sm:px-10"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p className="max-w-[62ch] text-sm leading-relaxed">
          Allow Google Analytics cookies? They count visitors and finished videos. Your Strava files and activities are
          never sent.
        </p>
        <div className="flex gap-3">
          <button className="btn border-2 border-ink" onClick={() => choose("denied")}>
            No thanks
          </button>
          <button className="btn border-2 border-ink" onClick={() => choose("granted")}>
            Allow
          </button>
        </div>
      </div>
    </section>
  );
}
