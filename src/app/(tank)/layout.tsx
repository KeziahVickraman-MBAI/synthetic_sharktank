// Root layout of the Synthetic Shark Tank journey (DESIGN.md). The older research pages have
// their own root layout in (legacy)/layout.tsx.
import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Geist, Geist_Mono } from "next/font/google";
import "../globals.css";
import ResourceGuide from "@/components/tank/ResourceGuide";
import { PHONE_APP_SCRIPT, PhoneAppFlag } from "@/components/tank/LayoutPreference";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
// The slide deck's display serif and handwriting, used only by the waiting animations and accent labels.
const deck = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat" });

export const metadata: Metadata = {
  title: "Synthetic Shark Tank",
  description: "Product ideas that move away from the average: a playful what-if, ideas grouped by industry, 3D prototypes and a panel of Sharks.",
};

export const viewport: Viewport = { themeColor: "#faf5ea" };

export default function TankRootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the head script may add data-phone-app before React hydrates.
    <html lang="en" className={`tank ${sans.variable} ${mono.variable} ${deck.variable} ${hand.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PHONE_APP_SCRIPT }} />
      </head>
      <body className="min-h-full overflow-x-hidden">
        <PhoneAppFlag />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:border focus:border-line-strong focus:bg-navy focus:p-3">
          Skip to content
        </a>
        <div className="flex min-h-dvh flex-col">{children}<ResourceGuide /></div>
      </body>
    </html>
  );
}
