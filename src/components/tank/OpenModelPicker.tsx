"use client";
// "Compare GLM and Kimi": the GLM lane and the Kimi lane answer the same jobs (same brief,
// industries and seeded plans) and their diversity is shown side by side. (The file keeps its old
// name from when GLM and Kimi shared one lane with a per-session picker; the picker is gone.)
import { GitCompareArrows } from "lucide-react";
import { openModelInfo } from "../../../config/tank/openModels";
import { compareVerdict } from "@/lib/tank/openCompare";
import type { OpenCompare, OpenCompareRun } from "@/lib/tank/types";
import { ModelMark } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Ping } from "@/components/ui/sonar";
import { cn } from "@/lib/utils";

const fmt = (x: number | null, digits = 3) => (x === null ? "–" : x.toFixed(digits));

function Side({ run, best }: { run: OpenCompareRun; best: boolean }) {
  const m = openModelInfo(run.model);
  return (
    <section className={cn("min-w-0 rounded-xl border bg-navy p-4", best ? "border-foam" : "border-line")} aria-label={`${m.label} results`}>
      <p className="flex items-center gap-2 text-lg font-semibold text-foam">
        <ModelMark provider={run.model} size={18} />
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

/** The GLM and Kimi lanes side by side. `unavailable` explains why the comparison cannot run (neither lane connected). */
export function OpenComparePanel({ result, onRun, running, error, unavailable = null }: { result: OpenCompare | null; onRun: () => void; running: boolean; error: string | null; unavailable?: string | null }) {
  const top = result ? Math.max(...result.runs.map((r) => r.diversity ?? -1)) : -1;
  const verdict = result ? compareVerdict(result) : null;
  return (
    <section className="space-y-4 rounded-xl border border-line bg-ocean p-5" aria-label="Compare GLM and Kimi" aria-busy={running}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foam">Compare GLM and Kimi</h2>
          <p className="text-sm text-mist">
            Both lanes answer the same jobs (same brief, industries and forced analogies) at the same temperature. Their ideas are measured, not added to the board. Diversity is the mean distance between a model&rsquo;s own ideas (higher = more varied). &ldquo;From obvious&rdquo; is how far they sit from the obvious answers; novelty is the board&rsquo;s 0&ndash;100 index.
          </p>
        </div>
        <Button variant="secondary" onClick={onRun} disabled={running || !!unavailable}>
          {running ? <Ping /> : <GitCompareArrows aria-hidden />}
          {running ? "Comparing" : result ? "Run again" : "Run the comparison"}
        </Button>
      </div>
      {unavailable && !running && <p className="text-sm text-mist">{unavailable}</p>}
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
