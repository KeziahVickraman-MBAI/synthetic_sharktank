import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Figtree, Fraunces } from "next/font/google";
import "../globals.css";
import Fin from "@/components/Fin";

const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  title: "Synthetic Shark Tank",
  description: "Pitch three product ideas to a panel of Sharks and leave with one to build",
};

export const viewport: Viewport = { themeColor: "#152c40" };

// Root layout of the earlier research flow (light "pitch room" look). The Deep Tank journey has its own in (tank)/layout.tsx.
export default function LegacyLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <header className="border-b border-rule bg-paper">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
            <Link href="/classic" className="flex min-h-11 items-center gap-2">
              <Fin className="h-6 w-6" />
              <span className="heading text-xl">Synthetic Shark Tank</span>
            </Link>
            <nav className="flex flex-wrap gap-x-5 text-sm text-slate">
              <Link href="/classic" className="flex min-h-11 items-center hover:text-action">
                Home
              </Link>
              <Link href="/" className="flex min-h-11 items-center hover:text-action">
                Deep Tank (new)
              </Link>
            </nav>
          </div>
        </header>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8 sm:py-8">{children}</main>
      </body>
    </html>
  );
}
