import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from "next/font/google";
import "./globals.css";
import Fin from "@/components/Fin";

const plex = IBM_Plex_Sans({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--font-plex" });
const plexCondensed = IBM_Plex_Sans_Condensed({ weight: ["500", "600", "700"], subsets: ["latin"], variable: "--font-plex-condensed" });

export const metadata: Metadata = {
  title: "Synthetic Shark Tank",
  description: "Pitch three product ideas to a panel of Sharks and leave with one to build",
};

export const viewport: Viewport = { themeColor: "#152c40" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plex.variable} ${plexCondensed.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <header className="pitch-frame">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
            <Link href="/" className="flex min-h-11 items-center gap-2">
              <Fin className="h-6 w-6" />
              <span className="heading text-xl">Synthetic Shark Tank</span>
            </Link>
            <nav className="flex flex-wrap gap-x-5 text-sm text-white/75">
              <Link href="/" className="flex min-h-11 items-center hover:text-white">
                Home
              </Link>
              <Link href="/welcome" className="flex min-h-11 items-center hover:text-white">How it works</Link>
              <Link href="/score" className="flex min-h-11 items-center hover:text-white">
                Score an idea
              </Link>
              <Link href="/history" className="flex min-h-11 items-center hover:text-white">
                Behind the project
              </Link>
            </nav>
          </div>
        </header>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">{children}</main>
      </body>
    </html>
  );
}
