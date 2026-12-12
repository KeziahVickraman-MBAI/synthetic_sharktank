"use client";
// The run log for one session: every prompt, model and output, newest first. Each call is one
// line until it is opened. Data comes from GET /api/log?sessionId=<id> (the shared run log).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, RefreshCw } from "lucide-react";
import { api } from "@/lib/client";
import { callsSummary, providerLabel, type RunCall } from "@/lib/tank/exports";
import { PROVIDER_IDS, type ProviderId } from "@/lib/tank/types";
import { useTank } from "@/components/tank/TankProvider";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Sonar } from "@/components/ui/sonar";
import SessionDownload from "@/components/tank/report/SessionDownload";

const SELECT = "min-h-11 rounded-lg border border-line-strong bg-navy px-3 text-[15px] text-foam";
const isLane = (v: string | undefined): v is ProviderId => (PROVIDER_IDS as string[]).includes(v ?? "");
/**
 * The lane a run-log entry came from. Entries written when GLM and Kimi shared one "open" lane
 * name it with open_model; the dropped GPT lane is still shown, marked as an earlier run.
 */
const laneOf = (c: { provider?: string; open_model?: unknown }): string | null => {
  if (c.provider === "open") return c.open_model === "kimi" ? "kimi" : "glm";
  if (c.provider === "gpt") return "gpt";
  return isLane(c.provider) ? c.provider : null;
};
const seconds = (ms: number | undefined) => (ms === undefined ? "–" : `${(ms / 1000).toFixed(1)} s`);
const duration = (ms: number) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`);

function pretty(raw: string | undefined): string {
  if (!raw) return "(nothing was returned)";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function Block({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium text-foam">{title}</h4>
        <Button size="sm" variant="ghost" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="dt-num mt-1 max-h-80 overflow-auto rounded-lg bg-ocean p-3 text-[13px] leading-relaxed whitespace-pre-wrap break-words text-foam">{text}</pre>
    </div>
  );
}

function Call({ c }: { c: RunCall }) {
  return (
    <details className="border-b border-line">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 py-3 text-[15px]">
        <time className="dt-num text-sm text-mist" dateTime={c.timestamp}>
          {new Date(c.timestamp).toLocaleTimeString()}
        </time>
        <span className="font-medium text-foam">{c.stage}</span>
        {laneOf(c) ? <ModelChip provider={laneOf(c)!} model={c.model} demo={!!c.mock} /> : <span className="text-sm text-mist">{c.provider ?? "unknown lane"}</span>}
        <span className="dt-num text-sm text-mist">{c.model}</span>
        <span className="dt-num text-sm text-mist">
          {c.prompt_id} v{c.prompt_version}
        </span>
        {c.attempt > 1 && <Badge tone="neutral">Attempt {c.attempt}</Badge>}
        <Badge tone={c.ok ? "outline" : "coral"}>{c.ok ? "OK" : "Failed"}</Badge>
        <span className="dt-num text-sm text-mist">{seconds(c.latency_ms)}</span>
        <span className="dt-num text-sm text-mist">{c.usage ? `${c.usage.input_tokens} in / ${c.usage.output_tokens} out tokens` : "no token count"}</span>
      </summary>
      <div className="space-y-4 pb-5">
        <p className="dt-num text-sm break-words text-mist">
          {new Date(c.timestamp).toLocaleString()} · call {c.id}
          {c.prompt_file && ` · prompts/${c.prompt_file}`}
          {c.served_by_model && c.served_by_model !== c.model && ` · served by ${c.served_by_model}`}
          {c.stop_reason && ` · stop: ${c.stop_reason}`}
        </p>
        {c.error && <p className="text-[15px] text-coral">{c.error}</p>}
        <Block title="System prompt" text={c.system ?? "(none)"} />
        <Block title="User prompt" text={c.user ?? "(none)"} />
        <Block title="Raw output" text={pretty(c.output_raw)} />
      </div>
    </details>
  );
}

export default function LogScreen() {
  const { session } = useTank();
  const [calls, setCalls] = useState<RunCall[] | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [stage, setStage] = useState("");
  const [lane, setLane] = useState("");

  useEffect(() => {
    let off = false;
    api<RunCall[]>(`/api/log?sessionId=${encodeURIComponent(session.id)}`)
      .then((list) => {
        if (off) return;
        setCalls(list); // the API answers newest first
        setError("");
      })
      .catch((e: Error) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, [session.id, tick]);

  const sum = useMemo(() => callsSummary(calls ?? []), [calls]);
  const stages = useMemo(() => Object.keys(sum.by_stage).sort(), [sum]);
  const lanes = useMemo(() => [...new Set((calls ?? []).map((c) => c.provider ?? "unknown"))].sort(), [calls]);
  const shown = (calls ?? []).filter((c) => (!stage || c.stage === stage) && (!lane || (c.provider ?? "unknown") === lane));

  return (
    <div className="mx-auto max-w-[960px] space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dt-label">Run log</p>
          <h1 className="mt-2 text-4xl">Every prompt, model and output</h1>
          <p className="mt-3 text-mist-hi">
            Each call the platform made for this session, newest first. Open a line to read the prompt and what the model returned.
          </p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            <Link href={`/tank/${session.id}`} className="dt-link">
              Back to the session
            </Link>
            <Link href={`/tank/${session.id}/report#report-downloads`} className="dt-link">
              All downloads
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <Button onClick={() => setTick((t) => t + 1)}>
            <RefreshCw aria-hidden />
            Refresh
          </Button>
          <Button asChild>
            <SessionDownload session={session} endpoint="export" params={{ kind: "calls" }} filename="calls.json">
              <Download aria-hidden />
              Calls as JSON
            </SessionDownload>
          </Button>
        </div>
      </div>

      {error && (
        <Panel role="alert" className="text-coral">
          The run log could not be loaded. {error}
        </Panel>
      )}
      {!calls && !error && <Sonar label="Reading the run log" />}

      {calls && calls.length === 0 && (
        <Panel>
          <p className="font-medium text-foam">No model has been called for this session yet.</p>
          <p className="mt-2 text-mist-hi">Calls appear here as soon as a stage asks a model for something: what-if cards, ideas, 3D models or the Sharks&apos; verdicts. A sample session has none, because its content is pre-filled.</p>
        </Panel>
      )}

      {calls && calls.length > 0 && (
        <>
          <p className="text-mist-hi">
            <span className="dt-num font-semibold text-foam">{sum.calls}</span> calls: <span className="dt-num">{sum.live}</span> live, <span className="dt-num">{sum.demo}</span> demo · <span className="dt-num">{sum.second_attempts}</span> second attempts ·{" "}
            <span className="dt-num">{sum.failed}</span> failed · <span className="dt-num">{duration(sum.latency_ms)}</span> in total · <span className="dt-num">{sum.tokens_in.toLocaleString()}</span> tokens in,{" "}
            <span className="dt-num">{sum.tokens_out.toLocaleString()}</span> out
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-mist">
              Stage
              <select className={SELECT} value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">All stages</option>
                {stages.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-mist">
              Model lane
              <select className={SELECT} value={lane} onChange={(e) => setLane(e.target.value)}>
                <option value="">All lanes</option>
                {lanes.map((l) => (
                  <option key={l} value={l}>
                    {providerLabel(l)}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-sm text-mist">
              Showing <span className="dt-num">{shown.length}</span> of <span className="dt-num">{calls.length}</span>
            </span>
          </div>
          <div className="border-t border-line-strong">
            {shown.map((c) => (
              <Call key={c.id} c={c} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
