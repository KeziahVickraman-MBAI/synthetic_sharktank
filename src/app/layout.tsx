import type { Metadata } from "next";
import Link from "next/link";
import { Bebas_Neue, Inter } from "next/font/google";
import "./globals.css";
import Fin from "@/components/Fin";

const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--font-bebas" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Synthetic Shark Tank",
  description: "Ideate a new physical product for your store, then face the Shark Panel",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bebas.variable} ${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-line/70">
          <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 text-gold">
              <Fin className="h-7 w-7" />
              <span className="display text-2xl text-ink">
                Synthetic <span className="text-gold">Shark Tank</span>
              </span>
            </Link>
            <nav className="flex gap-6 text-sm text-muted">
              <Link href="/" className="hover:text-gold">
                Home
              </Link>
              <Link href="/score" className="hover:text-gold">
                Score an idea
              </Link>
              <Link href="/history" className="hover:text-gold">
                Process history
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
