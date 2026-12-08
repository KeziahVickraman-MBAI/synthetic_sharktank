// The lucide icon for each industry (config/tank/industries.ts names it; this maps the name to the component).
import { createElement } from "react";
import { Accessibility, Baby, Bath, BedDouble, CookingPot, Droplets, Dumbbell, HeartHandshake, HeartPulse, Home, KeyRound, Laptop, PawPrint, Sofa, SprayCan, WashingMachine, Zap, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { Accessibility, Baby, Bath, BedDouble, CookingPot, Droplets, Dumbbell, HeartHandshake, HeartPulse, KeyRound, Laptop, PawPrint, Sofa, SprayCan, WashingMachine, Zap };

/** The industry's icon, by the name the deck gives it. Decorative: the name is always shown beside it. */
export function IndustryIcon({ name, className }: { name: string; className?: string }) {
  return createElement(ICONS[name] ?? Home, { className, "aria-hidden": true });
}
