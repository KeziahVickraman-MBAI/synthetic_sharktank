// Form controls (DESIGN.md section 8): white fill, a visible border, accent focus outline.
import * as React from "react";
import { cn } from "@/lib/utils";

const FIELD =
  "w-full rounded-lg border border-line-strong bg-navy px-3.5 py-2.5 text-base text-foam placeholder:text-mist/80 transition-colors duration-200 hover:border-mist focus:border-cyan disabled:cursor-not-allowed disabled:opacity-50";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(FIELD, "min-h-11", className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" rows={rows} className={cn(FIELD, "resize-y leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("block text-[15px] font-medium text-foam", className)} {...props} />;
}

/** A label, optional help text and a control, wired together for screen readers. */
export function Field({ label, help, htmlFor, children, className }: { label: string; help?: string; htmlFor: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {help && <p className="text-sm text-mist">{help}</p>}
      {children}
    </div>
  );
}
