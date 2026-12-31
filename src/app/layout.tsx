import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConsentBanner } from "@/components/consent-banner";
import { display } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Your year in one line",
  description: "Turn your Strava export into a video for Instagram Stories. Your files stay on your device.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={display.variable}>
      <body>
        {children}
        <ConsentBanner />
      </body>
    </html>
  );
}
