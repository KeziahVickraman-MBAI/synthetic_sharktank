// Root layout of the Deep Tank journey (DESIGN.md). The older research pages have their own
// root layout in (legacy)/layout.tsx.
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "../globals.css";
import Ambient from "@/components/tank/Ambient";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "Synthetic Shark Tank",
  description: "Product ideas that swim away from the average: play, three rival models, a living idea tree, 3D prototypes and a panel of Sharks.",
};

export const viewport: Viewport = { themeColor: "#050b1a" };

export default function TankRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`deep-tank ${display.variable} ${sans.variable} ${mono.variable} h-full`}>
      <body className="relative min-h-full overflow-x-hidden">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-navy focus:p-3">
          Skip to content
        </a>
        <Ambient />
        <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
      </body>
    </html>
  );
}
