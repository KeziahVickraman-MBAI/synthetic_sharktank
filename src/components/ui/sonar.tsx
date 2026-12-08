// The loading state: a plain spinner, always paired with a sentence saying what is happening.
// (The component names date from an earlier theme.)
import * as React from "react";
import { cn } from "@/lib/utils";

function Ring({ size, className }: { size: number; className?: string }) {
  return (
    <span
      className={cn("dt-spin inline-block shrink-0 rounded-full border-2 border-line-strong border-t-foam", className)}
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}

export function Sonar({ label, detail, size = 28, className }: { label: string; detail?: string; size?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-3 py-8 text-center", className)}>
      <Ring size={Math.min(size, 32)} />
      <span>
        <span className="block text-[15px] font-medium text-foam">{label}</span>
        {detail && <span className="mt-1 block text-sm text-mist">{detail}</span>}
      </span>
    </div>
  );
}

/** Inline version for buttons and rows. Takes the colour of the text around it. */
export function Ping({ className }: { className?: string }) {
  return <span className={cn("dt-spin inline-block size-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent opacity-80", className)} aria-hidden />;
}
