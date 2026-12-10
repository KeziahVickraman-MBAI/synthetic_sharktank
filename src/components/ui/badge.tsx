// Chips. ModelChip tells the three model lanes apart by letter and shape, not colour (DESIGN.md section 2).
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { providerInfo, type ProviderId } from "@/lib/tank/types";

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "border-transparent bg-ocean text-mist-hi",
      cyan: "border-transparent bg-cyan-soft text-cyan",
      coral: "border-transparent bg-coral-soft text-coral",
      outline: "border-line-strong text-foam",
      faded: "border-line text-faded",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export interface BadgeProps extends React.ComponentProps<"span">, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** The lane's marker shape with its letter: C circle = Claude, Z square = GLM, K triangle = Kimi. A lane from an older session (GPT) gets its own letter in a square. */
export function ModelMark({ provider, size = 18, className }: { provider: ProviderId | string; size?: number; className?: string }) {
  const p = providerInfo(provider);
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} className={cn("shrink-0", className)} aria-hidden>
      {p.shape === "circle" && <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      {p.shape === "square" && <rect x="2" y="2" width="16" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      {p.shape === "triangle" && <path d="M10 1.8 L18.6 17.4 H1.4 Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />}
      <text x="10" y={p.shape === "triangle" ? 15 : 13.8} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor" fontFamily="var(--font-mono)">
        {p.letter}
      </text>
    </svg>
  );
}

/** The lane that wrote something: its mark and name. */
export function ModelChip({ provider, model, demo, className }: { provider: ProviderId | string; model?: string; demo?: boolean; className?: string }) {
  const label = providerInfo(provider).label;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-mist-hi", className)} title={model ? `${label} · ${model}` : label}>
      <ModelMark provider={provider} size={16} />
      <span className="font-medium text-foam">{label}</span>
      {demo && <span className="rounded bg-ocean px-1 text-[11px] text-mist">sample</span>}
    </span>
  );
}
