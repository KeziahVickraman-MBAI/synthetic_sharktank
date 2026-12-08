// The panel (DESIGN.md section 5): white, a hairline border, 12px radius. No blur, no shadow.
// "glass" and "solid" look the same and are both kept so existing screens keep working.
// Inside a panel use tone="inset" rather than a second panel.
import * as React from "react";
import { cn } from "@/lib/utils";

const TONE = {
  glass: "dt-glass",
  solid: "dt-solid",
  inset: "rounded-lg bg-ocean",
} as const;

export interface PanelProps extends React.ComponentProps<"div"> {
  tone?: keyof typeof TONE;
  pad?: "none" | "sm" | "md" | "lg";
}

const PAD = { none: "", sm: "p-4", md: "p-6", lg: "p-8" } as const;

export function Panel({ className, tone = "glass", pad = "md", ...props }: PanelProps) {
  return <div data-slot="panel" className={cn(TONE[tone], PAD[pad], className)} {...props} />;
}

export function PanelTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-lg text-foam", className)} {...props} />;
}

export function PanelLabel({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("dt-label", className)} {...props} />;
}
