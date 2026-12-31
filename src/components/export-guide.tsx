import type { ReactNode } from "react";

const STRAVA_HELP = "https://support.strava.com/en-us/articles/15401919-how-do-i-export-my-strava-data";

const STEPS: { title: string; body: ReactNode }[] = [
  {
    title: "Log in on the Strava website",
    body: (
      <>
        Open{" "}
        <a href="https://www.strava.com/login" className="font-bold underline underline-offset-4">
          strava.com
        </a>{" "}
        in a browser. The mobile app can&apos;t export, and a computer is easiest.
      </>
    ),
  },
  {
    title: "Check that Strava is in English",
    body: "This site reads the English column names. If you use another language, switch before you request the export. You can switch back afterwards.",
  },
  {
    title: "Open Settings, then My Account",
    body: "Hover over your name at the top right and choose Settings. My Account is in the menu on the left.",
  },
  {
    title: "Under “Download your account”, select Get Started",
    body: "You may see account deletion options near here. You don't need any of them.",
  },
  {
    title: "Select Request download",
    body: "Strava emails a link to the address on your account. It may take a few hours.",
  },
  {
    title: "Download the zip and bring it here",
    body: "Leave it zipped. If your computer unzips it for you, choose the unzipped folder instead.",
  },
];

export function ExportGuide() {
  return (
    <section id="export" className="bg-paper px-5 py-14 sm:px-10 lg:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-5xl leading-none font-black sm:text-6xl">Get your data from Strava</h2>
        <ol className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(({ title, body }, i) => (
            <li key={title} className="border-t-4 border-ink pt-4">
              <span aria-hidden className="font-display text-6xl leading-none font-black text-coral">
                {i + 1}
              </span>
              <h3 className="mt-2 text-xl leading-snug font-bold">{title}</h3>
              <p className="mt-2 leading-relaxed">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10">
          Buttons moved?{" "}
          <a href={STRAVA_HELP} className="font-bold underline underline-offset-4">
            See Strava&apos;s own instructions
          </a>
        </p>
      </div>
    </section>
  );
}
