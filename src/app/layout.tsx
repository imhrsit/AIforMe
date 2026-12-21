import type { Metadata } from "next";
import { Geist, Instrument_Serif, JetBrains_Mono } from "next/font/google";

import { Analytics } from "@/components/site/analytics";
import { CommandPalette } from "@/components/site/command-palette";
import { CompareTray } from "@/components/site/compare-tray";
import { Shortcuts } from "@/components/site/shortcuts";
import { SITE_NAME, SITE_URL } from "@/lib/site-url";
import { themeScript } from "@/lib/theme";

import "./globals.css";

const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  subsets: ["latin"],
});

const sans = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: "Which AI model to use for the job, and why. One verdict, backed by benchmarks, pricing and speed.",
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${serif.variable} ${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="label sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:border focus:border-fg focus:bg-bg focus:px-3 focus:py-2 focus:text-fg"
        >
          Skip to content
        </a>
        {children}
        <CompareTray />
        <CommandPalette />
        <Shortcuts />
        {/* The script is served by Vercel; elsewhere it would only 404. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
