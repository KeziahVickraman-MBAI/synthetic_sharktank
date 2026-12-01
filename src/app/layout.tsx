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

export const viewport: Viewport = { themeColor: "#0d1b26" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plex.variable} ${plexCondensed.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <header className="border-b border-rule bg-sheet">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
            <Link href="/" className="flex min-h-11 items-center gap-2 text-ink">
              <Fin className="h-6 w-6" />
              <span className="heading text-xl">Synthetic Shark Tank</span>
            </Link>
            <nav className="flex gap-5 text-[15px] text-slate">
              <Link href="/" className="flex min-h-11 items-center hover:text-ink">
                Home
              </Link>
              <Link href="/score" className="flex min-h-11 items-center hover:text-ink">
                Score an idea
              </Link>
              <Link href="/history" className="flex min-h-11 items-center hover:text-ink">
                Process history
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">{children}</main>
      </body>
    </html>
  );
}
