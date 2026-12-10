"use client";
// The open-weight lane's model picker: GLM (default) or Kimi, both through the Hugging Face router,
// and (where the parent allows it) "Compare both open-weight", which runs both on the same brief
// and shows their diversity side by side. The choice is saved on the session, so every open-weight
// call in this session (ideas, augment, the Sharks) uses it.
import { useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { DEFAULT_OPEN_MODEL, OPEN_MODELS, openModelInfo, type OpenModelId } from "../../../config/tank/openModels";
import { compareVerdict } from "@/lib/tank/openCompare";
import type { OpenCompare, OpenCompareRun } from "@/lib/tank/types";
import { useTank } from "@/components/tank/TankProvider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { Ping } from "@/components/ui/sonar";
import { cn } from "@/lib/utils";

const COMPARE = "compare";
type View = OpenModelId | typeof COMPARE;

export default function OpenModelPicker({ allowCompare = false, onCompare, comparing = false, className }: { allowCompare?: boolean; onCompare?: () => void; comparing?: boolean; className?: string }) {
  const { session, status, act, busy } = useTank();
  const chosen = session.open_model ?? DEFAULT_OPEN_MODEL;
  const [view, setView] = useState<View>(chosen);
  const [error, setError] = useState<string | null>(null);
  const demo = session.mode === "demo";
  const options = status?.providers.find((p) => p.id === "open")?.options ?? [];
  const opt = (id: OpenModelId) => options.find((o) => o.id === id);
  const usable = (id: OpenModelId) => demo || !!opt(id)?.live;
  const anyUsable = demo || options.some((o) => o.live);
  const shown: View = view === COMPARE ? COMPARE : chosen;

  const change = async (v: View) => {
    setError(null);
    setView(v);
    if (v === COMPARE) {
      onCompare?.();
      return;
    }
    if (v === chosen) return;
    try {
      await act("set_open_model", { model: v }, { key: "open_model", quiet: true });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const note =
    shown === COMPARE
      ? `GLM and Kimi answer the same jobs at the same temperature. Their ideas are measured, not added to the board; the open-weight lane keeps using ${openModelInfo(chosen).label}.`
      : demo
        ? "Sample run: scripted answers, no model is called."
        : (opt(shown)?.note ?? "Checking the connection.");

  return (
    <div className={cn("max-w-md space-y-2", className)}>
      <Label htmlFor="open-model">Open-weight model</Label>
      <select
        id="open-model"
        value={shown}
        disabled={busy("open_model") || comparing}
        onChange={(e) => void change(e.target.value as View)}
        className="min-h-11 w-full rounded-lg border border-line-strong bg-navy px-3 text-base text-foam disabled:opacity-50"
      >
        {OPEN_MODELS.map((m) => (
          <option key={m.id} value={m.id} disabled={!usable(m.id)}>
            {m.label} ({m.vendor}){m.id === DEFAULT_OPEN_MODEL ? ", default" : ""}
            {demo ? "" : opt(m.id) ? (opt(m.id)!.live ? ` · ${opt(m.id)!.model}` : " · not connected") : ""}
          </option>
        ))}
        {allowCompare && (
          <option value={COMPARE} disabled={!anyUsable}>
            Compare both open-weight
          </option>
        )}
      </select>
      <p className="text-sm text-mist">{note}</p>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </div>
  );
}

const fmt = (x: number | null, digits = 3) => (x === null ? "–" : x.toFixed(digits));

function Side({ run, best }: { run: OpenCompareRun; best: boolean }) {
  const m = openModelInfo(run.model);
  return (
    <section className={cn("min-w-0 rounded-xl border bg-navy p-4", best ? "border-foam" : "border-line")} aria-label={`${m.label} results`}>
      <p className="text-lg font-semibold text-foam">
        {m.label} <span className="text-sm font-normal text-mist">({m.vendor})</span>
      </p>
      <p className="dt-num mt-1 text-xs break-all text-mist">{run.model_id}</p>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <dt className="dt-label">Diversity</dt>
          <dd className="dt-num text-2xl font-semibold text-foam">{fmt(run.diversity)}</dd>
        </div>
        <div>
          <dt className="dt-label">From obvious</dt>
          <dd className="dt-num text-2xl text-foam">{fmt(run.mean_dist)}</dd>
        </div>
        <div>
          <dt className="dt-label">Novelty</dt>
          <dd className="dt-num text-2xl text-foam">{run.mean_index ?? "–"}</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-mist">
        {run.n} idea{run.n === 1 ? "" : "s"}
        {run.failed ? `; ${run.failed} job${run.failed === 1 ? "" : "s"} failed` : ""}
      </p>
      {run.error && <p className="mt-1 text-sm text-coral">{run.error}</p>}
      {run.ideas.length > 0 && (
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-foam marker:text-mist">Its ideas</summary>
          <ul className="space-y-1.5 text-sm">
            {run.ideas.map((i, k) => (
              <li key={k}>
                <span className="font-medium text-foam">{i.name}</span> <span className="text-mist">({i.industry})</span>
                <span className="block text-mist-hi">{i.pitch}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** GLM and Kimi side by side. */
export function OpenComparePanel({ result, onRun, running, error }: { result: OpenCompare | null; onRun: () => void; running: boolean; error: string | null }) {
  const top = result ? Math.max(...result.runs.map((r) => r.diversity ?? -1)) : -1;
  const verdict = result ? compareVerdict(result) : null;
  return (
    <section className="space-y-4 rounded-xl border border-line bg-ocean p-5" aria-label="Compare both open-weight models" aria-busy={running}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foam">GLM and Kimi, same brief</h2>
          <p className="text-sm text-mist">
            Diversity is the mean distance between a model&rsquo;s own ideas (higher = more varied). &ldquo;From obvious&rdquo; is how far they sit from the obvious answers; novelty is the board&rsquo;s 0&ndash;100 index.
          </p>
        </div>
        <Button variant="secondary" onClick={onRun} disabled={running}>
          {running ? <Ping /> : <GitCompareArrows aria-hidden />}
          {running ? "Comparing" : result ? "Run again" : "Run the comparison"}
        </Button>
      </div>
      {running && <p className="text-sm text-mist-hi" aria-live="polite">Both models are writing ideas for the same jobs. This can take a minute or two.</p>}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {result && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {result.runs.map((r) => (
              <Side key={r.model} run={r} best={result.runs.length > 1 && r.diversity !== null && r.diversity === top && !result.demo} />
            ))}
          </div>
          {verdict && <p className="text-[15px] text-foam">{verdict}</p>}
          <p className="text-xs text-mist">
            {result.jobs} job{result.jobs === 1 ? "" : "s"} each ({result.industries.map((x) => x.name).join(", ")}), temperature {result.temperature.toFixed(1)}, measured with {result.engine}
            {result.baseline_n ? ` against ${result.baseline_n} obvious answers` : "; no obvious answers yet, so only diversity is measured"}. Every call is in the run log.
          </p>
        </>
      )}
    </section>
  );
}
