"use client";
// Which model writes the Sharks' verdicts: sample verdicts (no model), Claude, GLM or Kimi.
// Lanes that are not connected are shown but cannot be picked.
import { useState } from "react";
import { PROVIDERS, type ProviderId, type TankSession, type TankStatus } from "@/lib/tank/types";
import { Label } from "@/components/ui/input";

export type Judge = ProviderId | "sample";

const NAMES: Record<Judge, string> = { sample: "Sample verdicts (no model)", claude: "Claude (Anthropic)", glm: "GLM (Z.ai)", kimi: "Kimi (Moonshot)" };
const STORE = "tank-judge";

/** The default: sample in a sample run, otherwise the first connected lane. */
export function defaultJudge(session: TankSession, status: TankStatus | null): Judge {
  if (session.mode === "demo") return "sample";
  return status?.providers.find((p) => p.live)?.id ?? "sample";
}

export function useJudge(session: TankSession, status: TankStatus | null): [Judge, (j: Judge) => void] {
  // The last choice is remembered in this browser (read once, on first render in the browser).
  const [picked, setPicked] = useState<Judge | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = window.localStorage.getItem(STORE) as Judge | null;
      return saved && Object.hasOwn(NAMES, saved) ? saved : null; // an old choice ("gpt", "open") is dropped
    } catch {
      return null;
    }
  });
  const live = (j: Judge) => j === "sample" || !!status?.providers.find((p) => p.id === j)?.live;
  const judge = picked && live(picked) ? picked : defaultJudge(session, status);
  const set = (j: Judge) => {
    setPicked(j);
    try {
      window.localStorage.setItem(STORE, j);
    } catch {
      // not remembered, still used for this run
    }
  };
  return [judge, set];
}

/** `session` is accepted for the Sharks screen's call sites; the lanes no longer depend on it. */
export default function JudgePicker({ value, onChange, status, disabled }: { value: Judge; onChange: (j: Judge) => void; status: TankStatus | null; disabled?: boolean; session?: TankSession }) {
  const lane = (id: ProviderId) => status?.providers.find((p) => p.id === id);
  const modelOf = (id: ProviderId) => lane(id)?.model;
  const hf = value === "glm" || value === "kimi";
  const note =
    value === "sample"
      ? "Scripted verdicts built from each Shark's record. No model is called."
      : `${modelOf(value) ?? NAMES[value]} writes all four Sharks' verdicts${hf ? " at temperature 0.3" : ""}. Each Shark gets its own record and rules in the prompt.`;
  return (
    <div className="max-w-md space-y-2">
      <Label htmlFor="judge">Who writes the verdicts</Label>
      <select
        id="judge"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Judge)}
        className="min-h-11 w-full rounded-lg border border-line-strong bg-navy px-3 text-base text-foam disabled:opacity-50"
      >
        <option value="sample">{NAMES.sample}</option>
        {PROVIDERS.map((p) => {
          const st = lane(p.id);
          return (
            <option key={p.id} value={p.id} disabled={!st?.live}>
              {NAMES[p.id]}
              {st?.live ? ` · ${modelOf(p.id)}` : " · not connected"}
            </option>
          );
        })}
      </select>
      <p className="text-sm text-mist">{note}</p>
      {status && status.live_count === 0 && <p className="text-sm text-mist">No model is connected. Add a key to .env.local to use one (see docs/sharks.md).</p>}
    </div>
  );
}
