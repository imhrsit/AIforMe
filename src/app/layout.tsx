import type { Metadata } from "next";
import { Geist, Instrument_Serif, JetBrains_Mono } from "next/font/google";

import { CommandPalette } from "@/components/site/command-palette";
import { CompareTray } from "@/components/site/compare-tray";
import { Shortcuts } from "@/components/site/shortcuts";
import { getPaletteItems } from "@/db/queries/palette";
import { themeScript } from "@/lib/theme";

import "./globals.css";

const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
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
  title: {
    default: "AIforMe",
    template: "%s · AIforMe",
  },
  description: "Which AI model to use for the job, and why. One verdict, backed by benchmarks, pricing and speed.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const paletteItems = await getPaletteItems();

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
        {children}
        <CompareTray />
        <CommandPalette items={paletteItems} />
        <Shortcuts />
      </body>
    </html>
  );
}
