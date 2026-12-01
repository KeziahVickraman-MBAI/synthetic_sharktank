"use client";
import { useState, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { currentStep } from "@/lib/flow";
import { patch, requestCount, serverRequestCount, subscribeRequests, type StepProps } from "./steps/common";

export default function JourneyControls({ session, onUpdate }: StepProps) {
  const inFlight = useSyncExternalStore(subscribeRequests, requestCount, serverRequestCount) > 0;
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const crossStage = session.undo && currentStep({ ...session, ...session.undo.state }) !== currentStep(session);
  async function undo() {
    setBusy(true); setMessage("");
    try { onUpdate(await patch(session, { action: "undo" })); setConfirm(false); setMessage("Last action undone."); }
    catch (e) { setMessage(`${(e as Error).message} Your current work is still here. Try again.`); }
    finally { setBusy(false); }
  }
  return <div className="text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button className="btn-quiet" disabled={busy || inFlight || !!session.pending || !session.undo} onClick={() => crossStage ? setConfirm(true) : undo()}>
        <RotateCcw className="h-4 w-4" aria-hidden /> {busy ? "Undoing…" : `Undo${session.undo ? `: ${session.undo.label}` : " last action"}`}
      </button>
      <details className="max-w-lg"><summary className="min-h-11 py-2 text-slate">Help with this step</summary><p className="pb-3 text-slate">Work through the highlighted stage. Expand pitch details when needed. Undo reverses your last saved decision or pitch change; while typing, use your usual text undo shortcut. You make the final choice.</p></details>
    </div>
    {confirm && <div className="my-2 rounded-md border border-rule bg-sheet p-4"><p>Return to the previous stage? Results generated after that decision will be cleared. Your earlier answers are kept.</p><div className="mt-3 flex gap-3"><button className="btn" disabled={busy || inFlight || !!session.pending} onClick={undo}>Undo and go back</button><button className="btn-quiet" disabled={busy} onClick={() => setConfirm(false)}>Keep working here</button></div></div>}
    <p role="status" aria-live="polite">{inFlight ? "Working… Your changes are being processed." : message}</p>
  </div>;
}
