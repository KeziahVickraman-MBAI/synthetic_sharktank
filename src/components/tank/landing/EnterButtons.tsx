"use client";
// The two ways in: your own brief, or the scripted example run.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/client";
import { rememberTank } from "@/lib/tank/clientSession";
import type { TankSession, TankStatus } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import AccessDialog, { hasAccess } from "./AccessDialog";

let statusOnce: Promise<TankStatus> | null = null;
export const getStatus = () => (statusOnce ??= api<TankStatus>("/api/tank/status"));

export function useStatus() {
  const [status, setStatus] = useState<TankStatus | null>(null);
  useEffect(() => {
    getStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);
  return status;
}

export default function EnterButtons({ showHint = true }: { showHint?: boolean }) {
  const router = useRouter();
  const status = useStatus();
  const [busy, setBusy] = useState<"own" | "example" | null>(null);
  const [error, setError] = useState("");
  // Which button is waiting on the access code (null: the modal is closed).
  const [gate, setGate] = useState<boolean | null>(null);

  // Ask for the access code first, unless this browser already has a valid access cookie.
  async function enter(example: boolean) {
    setError("");
    if (await hasAccess()) start(example);
    else setGate(example);
  }

  async function start(example: boolean) {
    setBusy(example ? "example" : "own");
    setError("");
    try {
      const s = await api<TankSession>("/api/tank/session", "POST", example ? { mode: "demo", example: true } : {});
      rememberTank(s);
      router.push(`/tank/${s.id}/brief`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  const live = status?.live_count ?? 0;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" size="lg" disabled={!!busy} onClick={() => enter(false)}>
          {busy === "own" ? "Starting…" : "Start with your idea"}
          <ArrowRight aria-hidden />
        </Button>
        <Button variant="outline" size="lg" disabled={!!busy} onClick={() => enter(true)}>
          {busy === "example" ? "Opening the example…" : "See an example run"}
        </Button>
        <AccessDialog
          open={gate !== null}
          onOpenChange={(open) => !open && setGate(null)}
          onGranted={() => {
            const example = gate === true;
            setGate(null);
            start(example);
          }}
        />
        <span className="font-hand text-lg text-mist-hi">← inspired by our in-house entrepreneur</span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {showHint && status && (
        <p className="text-sm text-mist">
          {live === 0
            ? "Sample mode: explore the full journey with scripted ideas."
            : "Live mode: your ideas will be generated for your brief."}
        </p>
      )}
    </div>
  );
}
