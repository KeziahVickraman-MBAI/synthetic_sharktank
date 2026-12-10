// The lucide icon for each industry (config/tank/industries.ts names it; this maps the name to the component).
import { createElement } from "react";
import { Accessibility, BedDouble, Blocks, Bot, CalendarDays, CookingPot, Dumbbell, HeartPulse, Home, Images, KeyRound, Languages, Laptop, Mic, PawPrint, ScanEye, Sparkles, Zap, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { Accessibility, BedDouble, Blocks, Bot, CalendarDays, CookingPot, Dumbbell, HeartPulse, Images, KeyRound, Languages, Laptop, Mic, PawPrint, ScanEye, Sparkles, Zap };

/** The industry's icon, by the name the deck gives it. Decorative: the name is always shown beside it. */
export function IndustryIcon({ name, className }: { name: string; className?: string }) {
  return createElement(ICONS[name] ?? Home, { className, "aria-hidden": true });
}
