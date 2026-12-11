"use client";
// The "use the example" button for the read-back and the product profile, so a demo can start from any screen.
// Asks before replacing answers the person has typed.
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function ExampleButton({ hasTyped, busy, error, onExample }: { hasTyped: boolean; busy: boolean; error: string | null; onExample: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {confirm ? (
        <span className="flex flex-wrap items-center gap-2 text-sm text-mist-hi">
          This replaces your answers.
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { setConfirm(false); onExample(); }}>
            Replace with the example
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
            Keep mine
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => (hasTyped ? setConfirm(true) : onExample())}>
          {busy ? "Loading…" : "Use the example brief and profile"}
        </Button>
      )}
      {error && (
        <p role="alert" className="w-full text-right text-sm text-coral">
          {error}
        </p>
      )}
    </div>
  );
}
