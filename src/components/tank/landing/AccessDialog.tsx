"use client";
// The access-code modal shown before entering the journey. The code is checked on the server
// (/api/access), which sets an httpOnly cookie on success. Esc and a click outside close it (Radix).
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const WRONG = "That code didn't work. Try again.";

/** Does this browser already hold a valid access cookie? */
export async function hasAccess(): Promise<boolean> {
  try {
    const res = await fetch("/api/access", { cache: "no-store" });
    return res.ok && ((await res.json()) as { ok?: boolean }).ok === true;
  } catch {
    return false;
  }
}

export default function AccessDialog({ open, onOpenChange, onGranted }: { open: boolean; onOpenChange: (open: boolean) => void; onGranted: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  function change(next: boolean) {
    if (!next) {
      setCode("");
      setError("");
    }
    onOpenChange(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    setError("");
    try {
      const res = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      if (res.ok) {
        setCode("");
        onGranted();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(res.status === 429 && data?.error ? data.error : WRONG);
      setCode("");
      input.current?.focus();
    } catch {
      setError(WRONG);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          input.current?.focus();
        }}
      >
        <DialogTitle>Enter access code</DialogTitle>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label htmlFor="access-code" className="sr-only">
            Access code
          </label>
          <Input
            ref={input}
            id="access-code"
            type="password"
            autoComplete="off"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? "access-code-error" : undefined}
          />
          {error && (
            <p id="access-code-error" role="alert" className="text-sm text-coral">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={checking || code.length === 0}>
            {checking ? "Checking…" : "Let me in"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
