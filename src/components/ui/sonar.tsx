// The loading state: sonar rings. Always paired with a sentence saying what is happening.
import * as React from "react";
import { cn } from "@/lib/utils";

export function Sonar({ label, detail, size = 72, className }: { label: string; detail?: string; size?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-4 py-8 text-center", className)}>
      <span className="relative block" style={{ width: size, height: size }} aria-hidden>
        <span className="dt-sonar-ring absolute inset-0 rounded-full border border-cyan/60" />
        <span className="dt-sonar-ring absolute inset-0 rounded-full border border-cyan/60" style={{ animationDelay: "-1.2s" }} />
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan" />
      </span>
      <span>
        <span className="block text-[15px] font-medium text-foam">{label}</span>
        {detail && <span className="mt-1 block text-sm text-mist">{detail}</span>}
      </span>
    </div>
  );
}

/** Inline version for buttons and rows. */
export function Ping({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-block size-3", className)} aria-hidden>
      <span className="dt-sonar-ring absolute inset-0 rounded-full border border-current" />
      <span className="absolute top-1/2 left-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
    </span>
  );
}
