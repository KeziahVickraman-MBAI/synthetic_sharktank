"use client";
// The "use the example" button for the Brief screens, so a demo can start from any of them. It sits
// in the top-right row of buttons; the screen shows any error. Asks before replacing typed answers.
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function ExampleButton({ hasTyped, busy, label = "Use the example", onExample }: { hasTyped: boolean; busy: boolean; label?: string; onExample: () => void }) {
  const [confirm, setConfirm] = useState(false);
  if (confirm)
    return (
      <span className="flex flex-wrap items-center gap-2 text-sm text-mist-hi">
        This replaces your answers.
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setConfirm(false);
            onExample();
          }}
        >
          Replace
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          Keep mine
        </Button>
      </span>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => (hasTyped ? setConfirm(true) : onExample())} title="The example is inspired by our in-house entrepreneur.">
        {busy ? "Loading…" : label}
      </Button>
      <span className="font-hand text-base text-mist-hi">inspired by our in-house entrepreneur</span>
    </span>
  );
}
