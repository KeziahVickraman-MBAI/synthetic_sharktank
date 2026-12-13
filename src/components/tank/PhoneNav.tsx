"use client";
// The phone app's frame: a compact top bar (step and progress, a menu sheet) and ONE sticky bottom bar
// for Back and Next. Both are rendered for every visitor but only shown under html[data-phone-app]
// (phone-app.css), so the desktop layout is untouched.
//
// What Back and Next do, most specific first:
//   "step"   - a screen with steps of its own (the Brief questions) takes over the bar for those steps;
//   "screen" - a screen's own main action (Save & export on the Plan);
//   "stage"  - the stage's StageNext passes its label, note and lock reason;
//   default - the previous and the next stage of the journey.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, Lock, Menu, ScrollText } from "lucide-react";
import { STAGES, STAGE_IDS, isStageId, lockReason, stageInfo, stagePath, stageStates, type StageId } from "@/lib/tank/flow";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Ping } from "@/components/ui/sonar";
import { FinMark } from "./Fin";
import { LayoutPreference } from "./LayoutPreference";
import { useTank } from "./TankProvider";

export interface PhoneNavAction {
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Next only: a quieter button when a decision on the screen is still expected. */
  quiet?: boolean;
}
export interface PhoneNavConfig {
  /** undefined: fall through to the next level; null: no button. */
  back?: PhoneNavAction | null;
  next?: PhoneNavAction | null;
  /** A short line above the buttons (what is still needed, what happens next). */
  hint?: string | null;
}
type Level = "stage" | "screen" | "step";
/** Most specific first. */
const LEVELS: Level[] = ["step", "screen", "stage"];

interface Store {
  /** The current config of every level (read at render for labels, at tap time for callbacks). */
  get: () => Partial<Record<Level, PhoneNavConfig | null>>;
  set: (level: Level, config: PhoneNavConfig | null) => void;
  bump: () => void;
  /** Changes on every bump, so the bar (a context consumer) re-renders. */
  version: number;
}
const PhoneNavContext = createContext<Store | null>(null);

/** Shape of a config without its callbacks: the bar re-renders only when this changes. */
const shape = (c: PhoneNavConfig | null | undefined) => JSON.stringify(c ?? null, (_k, v) => (typeof v === "function" ? 1 : v));

/**
 * Hand the bottom bar what Back/Next should do on this screen. Call it on every render with the
 * current config (or null to give the bar back). Safe to call anywhere: outside a tank it does nothing.
 */
export function usePhoneNav(level: Level, config: PhoneNavConfig | null) {
  const store = useContext(PhoneNavContext);
  const last = useRef<string>("");
  useEffect(() => {
    if (!store) return;
    store.set(level, config); // always the latest callbacks
    const s = shape(config);
    if (s !== last.current) {
      last.current = s;
      store.bump();
    }
  });
  const set = store?.set;
  const bump = store?.bump;
  useEffect(() => () => {
    if (!set || !bump) return;
    set(level, null);
    bump();
  }, [set, bump, level]);
}

export function PhoneNavProvider({ children }: { children: ReactNode }) {
  const configs = useRef<Partial<Record<Level, PhoneNavConfig | null>>>({});
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const get = useCallback(() => configs.current, []);
  const set = useCallback((level: Level, config: PhoneNavConfig | null) => {
    configs.current[level] = config;
  }, []);
  const store = useMemo<Store>(() => ({ get, set, bump, version }), [get, set, bump, version]);
  return <PhoneNavContext.Provider value={store}>{children}</PhoneNavContext.Provider>;
}

function useCurrentStage(): StageId | null {
  const segment = usePathname().split("/")[3] ?? "";
  return isStageId(segment) ? segment : null;
}

/** The compact top bar: the mark, "Step 2 of 6 · Play", a six-part progress strip, and the menu. */
export function PhoneTopBar() {
  const { session } = useTank();
  const current = useCurrentStage();
  const states = stageStates(session);
  const [open, setOpen] = useState(false);
  const index = current ? STAGE_IDS.indexOf(current) : -1;
  const title = current ? stageInfo(current).title : "Your tank";
  return (
    <div className="phone-app-only phone-topbar">
      <div className="flex items-center gap-3 px-4 pt-2 pb-2">
        <Link href="/" aria-label="Synthetic Shark Tank: home" className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-foam bg-navy text-foam shadow-[2px_2px_0_var(--color-foam)]">
          <FinMark className="size-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="dt-label leading-tight">{index >= 0 ? `Step ${index + 1} of ${STAGE_IDS.length}` : "Earlier screen"}</p>
          <p className="truncate font-display text-lg leading-tight font-semibold text-foam">{title}</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} aria-label="Menu: stages and settings" aria-haspopup="dialog" className="grid size-12 shrink-0 place-items-center rounded-xl border-2 border-foam bg-navy text-foam shadow-[2px_2px_0_var(--color-foam)] active:translate-y-px active:shadow-none">
          <Menu className="size-5" aria-hidden />
        </button>
      </div>
      <ol className="flex gap-1.5 px-4 pb-2.5" aria-label="Progress">
        {STAGES.map((st, i) => (
          <li key={st.id} className="flex-1">
            <span className={cn("block h-1.5 rounded-full border border-foam/70", i === index ? "bg-cyan" : states[st.id] === "done" ? "bg-foam" : states[st.id] === "locked" ? "bg-transparent opacity-40" : "bg-navy")} />
            <span className="sr-only">{`${st.n}. ${st.title}: ${i === index ? "current" : states[st.id]}`}</span>
          </li>
        ))}
      </ol>
      <PhoneMenu open={open} onOpenChange={setOpen} current={current} />
    </div>
  );
}

/** The menu sheet: the six stages, save status, run mode, run log, layout switch and the report. */
function PhoneMenu({ open, onOpenChange, current }: { open: boolean; onOpenChange: (open: boolean) => void; current: StageId | null }) {
  const { session, status, busyKeys } = useTank();
  const states = stageStates(session);
  const close = () => onOpenChange(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="phone-menu-desc">
        <DialogTitle>Your journey</DialogTitle>
        <DialogDescription id="phone-menu-desc" className="flex flex-wrap items-center gap-2 text-sm">
          <span role="status" className="inline-flex items-center gap-1.5">{busyKeys.length ? <><Ping /> Working…</> : <><Check className="size-3.5" aria-hidden /> Saved</>}</span>
          <Badge tone="outline">{session.mode === "demo" ? (session.example ? "Example run" : "Sample run") : `Live run${status ? ` · ${status.live_count ?? 0} of 3 models` : ""}`}</Badge>
        </DialogDescription>
        <nav aria-label="Journey stages" className="mt-4">
          <ol className="space-y-2">
            {STAGES.map((st) => {
              const state = states[st.id];
              const active = st.id === current;
              const inner = (
                <>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border-2 border-foam text-sm font-semibold", active ? "bg-cyan text-navy" : state === "done" ? "bg-foam text-navy" : "bg-navy")}>{state === "done" && !active ? <Check className="size-4" aria-hidden /> : st.n}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{st.title}</span>
                    <span className="block text-sm text-mist">{state === "locked" ? lockReason(st.id, session) : st.verb}</span>
                  </span>
                  {state === "locked" && <Lock className="size-4 shrink-0 text-faded" aria-hidden />}
                </>
              );
              const cls = cn("flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2", active ? "border-foam bg-ocean" : "border-line");
              return (
                <li key={st.id}>
                  {state === "locked" ? (
                    <span className={cn(cls, "text-faded")} aria-disabled>{inner}</span>
                  ) : (
                    <Link href={stagePath(session.id, st.id)} aria-current={active ? "step" : undefined} onClick={close} className={cls}>{inner}</Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="mt-5 space-y-2 border-t border-line pt-4">
          {session.exploration_parent && <Link href={`/tank/${session.exploration_parent}/generate`} onClick={close} className="flex min-h-12 items-center gap-2 rounded-lg px-2 hover:bg-ocean">Original run</Link>}
          <Link href={`/tank/${session.id}/log`} onClick={close} className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-ocean"><ScrollText className="size-5 text-mist" aria-hidden /> Run log</Link>
          <a href="/resources" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-ocean"><BookOpen className="size-5 text-mist" aria-hidden /> Method and model report<span className="sr-only"> (opens in a new tab)</span></a>
          <div className="flex min-h-12 items-center justify-between gap-3 px-2">
            <span className="text-sm text-mist-hi">Layout</span>
            <LayoutPreference />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BarButton({ action, kind }: { action: PhoneNavAction; kind: "back" | "next" }) {
  const cls = cn(
    "phone-bar-button inline-flex min-h-13 items-center justify-center gap-2 rounded-xl border-2 border-foam px-4 text-base font-semibold select-none disabled:opacity-45 aria-disabled:opacity-45 active:translate-y-px active:shadow-none",
    kind === "back" ? "bg-navy text-foam shadow-[3px_3px_0_var(--color-foam)]" : action.quiet ? "min-w-0 flex-1 bg-navy text-foam shadow-[3px_3px_0_var(--color-foam)]" : "min-w-0 flex-1 bg-foam text-navy shadow-[3px_3px_0_var(--color-cyan)]",
  );
  const body = (
    <>
      {kind === "back" && <ArrowLeft className="size-5 shrink-0" aria-hidden />}
      <span className={kind === "next" ? "truncate" : undefined}>{action.label}</span>
      {kind === "next" && (action.disabled ? <Lock className="size-4 shrink-0" aria-hidden /> : <ArrowRight className="size-5 shrink-0" aria-hidden />)}
    </>
  );
  if (action.href && !action.disabled)
    return (
      <Link href={action.href} onClick={action.onClick} className={cls}>
        {body}
      </Link>
    );
  return (
    <button type="button" disabled={action.disabled} onClick={action.onClick} className={cls}>
      {body}
    </button>
  );
}

/** The one bottom bar: Back and Next, with a short hint above them. */
export function PhoneBottomBar() {
  const store = useContext(PhoneNavContext);
  const { session } = useTank();
  const current = useCurrentStage();
  // Read the configs at render for the labels, and again at tap time for the callbacks, so a tap
  // always runs the screen's latest handler (the bar only re-renders when a label changes).
  const resolve = () => {
    const configs = store?.get() ?? {};
    return LEVELS.map((l) => configs[l] ?? null);
  };
  const first = <K extends keyof PhoneNavConfig>(levels: (PhoneNavConfig | null)[], k: K): PhoneNavConfig[K] | undefined => levels.find((c) => c && c[k] !== undefined)?.[k];
  const levels = resolve();

  const at = current ? STAGE_IDS.indexOf(current) : -1;
  const prev = at > 0 ? STAGE_IDS[at - 1] : null;
  const after = at >= 0 ? (STAGE_IDS[at + 1] ?? null) : null;
  const reason = after ? lockReason(after, session) : null;
  const fallback: PhoneNavConfig = {
    back: prev ? { label: stageInfo(prev).title, href: stagePath(session.id, prev) } : at === 0 ? { label: "Home", href: "/" } : current ? null : { label: "Journey", href: stagePath(session.id, "brief") },
    next: after ? { label: stageInfo(after).title, href: stagePath(session.id, after), disabled: !!reason } : null,
    hint: reason ? `Next: ${stageInfo(after!).title}. ${reason}` : null,
  };
  const pick = <K extends keyof PhoneNavConfig>(k: K): PhoneNavConfig[K] => {
    const v = first(levels, k);
    return v !== undefined ? v : fallback[k];
  };
  const live = (k: "back" | "next", a: PhoneNavAction | null | undefined) =>
    a?.onClick
      ? {
          ...a,
          onClick: () => {
            const now = first(resolve(), k);
            (now?.onClick ?? a.onClick)?.();
          },
        }
      : a;
  const back = live("back", pick("back"));
  const next = live("next", pick("next"));
  const hint = pick("hint");
  if (!back && !next) return null;
  return (
    <nav aria-label="Back and next" className="phone-app-only phone-bottombar print:hidden">
      {hint && <p className="mb-2 line-clamp-2 text-sm text-mist-hi" aria-live="polite">{hint}</p>}
      <div className="flex items-center gap-3">
        {back && <BarButton action={back} kind="back" />}
        {next ? <BarButton action={next} kind="next" /> : <span className="flex-1" />}
      </div>
    </nav>
  );
}
