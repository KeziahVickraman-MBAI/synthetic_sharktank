"use client";
// The top of every stage screen: the mark, the six stages with their state, and the session's mode.
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutPreference } from "./LayoutPreference";
import { PhoneTopBar } from "./PhoneNav";
import { stageWidth } from "./stageWidth";
import { Check, Lock, X } from "lucide-react";
import { STAGES, isStageId, lockReason, stagePath, stageStates } from "@/lib/tank/flow";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Ping } from "@/components/ui/sonar";
import { FinMark } from "./Fin";
import { useTank } from "./TankProvider";

export default function StageRail() {
  const { session, status, error, clearError, busyKeys } = useTank();
  const working = busyKeys.length > 0;
  const segment = usePathname().split("/")[3] ?? "";
  const current = isStageId(segment) ? segment : null;
  const width = stageWidth(segment);
  const states = stageStates(session);
  const live = status?.live_count ?? 0;

  // On narrow screens the stages scroll sideways: keep the current one in view.
  const activeRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current]);

  return (
    <header className="sticky top-0 z-40 print:hidden border-b border-line bg-abyss">
      <PhoneTopBar />
      <div className={`workspace-topbar phone-app-hide mx-auto flex ${width} items-center justify-between gap-4 px-6 pt-3 lg:px-8`}>
        <Link href="/" className="flex min-h-11 items-center gap-2.5 text-foam">
          <FinMark className="size-6" />
          <span className="workspace-brand text-sm sm:text-[17px] font-semibold tracking-tight">Synthetic Shark Tank</span>
        </Link>
        <div className="workspace-status items-center gap-3">
          {/* Save status: every change is saved by the server as it happens. */}
          <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 text-xs text-mist">
            {working ? (
              <>
                <Ping /> Working…
              </>
            ) : (
              <>
                <Check className="size-3.5" aria-hidden /> Saved
              </>
            )}
          </span>
          {session.mode === "demo" ? (
            <Badge tone="outline" title={session.example ? "Inspired by our in-house entrepreneur. Scripted, no model is called." : "Scripted sample output. No model is being called."}>
              {session.example ? "Example run" : "Sample run"}
            </Badge>
          ) : (
            <Badge tone="outline" title="Ideas come from the connected models.">
              Live run{status ? ` · ${live} of 3 models` : ""}
            </Badge>
          )}
          {session.exploration_parent && <Link href={`/tank/${session.exploration_parent}/generate`} className="text-sm text-mist hover:text-foam">Original run</Link>}
          <Link href={`/tank/${session.id}/log`} className="hidden min-h-11 items-center text-sm text-mist transition-colors hover:text-foam sm:flex">
            Run log
          </Link>
        </div>
        <LayoutPreference />
      </div>

      <details className="workspace-phone-only workspace-stage-menu phone-app-hide relative mx-6">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium">{current ? `Step ${STAGES.findIndex(s => s.id === current) + 1} of 6 · ${STAGES.find(s => s.id === current)?.title}` : "Journey stages"}<span aria-hidden>⌄</span></summary>
        <nav aria-label="Journey stages" className="absolute inset-x-0 top-full z-50 rounded-lg border border-line bg-navy p-2 shadow-lg"><ol>{STAGES.map(st => <li key={st.id}>{states[st.id] === "locked" ? <span className="block px-3 py-3 text-sm text-mist">{st.n}. {st.title} · {lockReason(st.id, session)}</span> : <Link className="block min-h-11 rounded px-3 py-3 text-sm hover:bg-ocean" aria-current={st.id === current ? "step" : undefined} href={stagePath(session.id, st.id)} onClick={e => { const menu = e.currentTarget.closest("details"); if (menu) menu.open = false; }}>{st.n}. {st.title}{states[st.id] === "done" ? " ✓" : ""}</Link>}</li>)}</ol></nav>
      </details>

      <nav aria-label="Stages" className={`workspace-wide-only phone-app-hide mx-auto ${width} overflow-x-auto px-4 lg:px-6`}>
        <ol className="flex min-w-max gap-1">
          {STAGES.map((st) => {
            const state = states[st.id];
            const active = st.id === current;
            const inner = (
              <>
                <span className={cn("dt-num text-xs", active ? "text-foam" : state === "locked" ? "text-faded" : "text-mist")}>{st.n}</span>
                {/* On a phone only the current stage's name shows; the others keep theirs for screen readers and as a tooltip. */}
                <span className={cn("text-sm font-medium", active ? "text-foam" : state === "locked" ? "text-faded" : "text-mist-hi", !active && "sr-only md:not-sr-only")}>{st.title}</span>
                {state === "done" && !active && <Check className="size-3.5 text-mist" aria-hidden />}
                {state === "locked" && <Lock className="size-3 text-faded" aria-hidden />}
                <span className="sr-only">{state === "done" ? " (done)" : state === "locked" ? " (locked)" : active ? " (current)" : ""}</span>
              </>
            );
            const cls = cn("flex min-h-11 items-center gap-2 border-b-2 px-3 transition-colors duration-200", active ? "border-foam" : "border-transparent");
            return (
              <li key={st.id} ref={active ? activeRef : undefined} title={`Step ${st.n}: ${st.title}`}>
                {state === "locked" ? (
                  <span className={cn(cls, "cursor-not-allowed")} aria-disabled title={lockReason(st.id, session) ?? undefined}>
                    {inner}
                  </span>
                ) : (
                  <Link href={stagePath(session.id, st.id)} aria-current={active ? "step" : undefined} className={cn(cls, !active && "hover:border-line-strong")}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {error && (
        <div role="alert" className="border-t border-coral/40 bg-coral-soft">
          <div className={`mx-auto flex ${width} items-center justify-between gap-4 px-6 py-2 text-sm text-foam lg:px-8`}>
            <span>{error}</span>
            <button onClick={clearError} className="grid size-9 shrink-0 place-items-center rounded-lg text-mist-hi hover:bg-ocean hover:text-foam" aria-label="Dismiss">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
