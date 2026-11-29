"use client";
import { Fragment, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";
import { sessionMetrics, type SessionMetrics } from "@/lib/metrics";

function Box({ code, title, children }: { code: string; title: string; children: React.ReactNode }) {
  return (
    <div className="card p-4! space-y-1 text-sm">
      <div className="kicker">
        {code} · {title}
      </div>
      {children}
    </div>
  );
}

// Evidence per module, for the report (spec part 1c: "Log:" lines of M1-M4).
function Evidence({ m }: { m: SessionMetrics }) {
  if (!m.modules) return <p className="text-sm text-muted">This session was created before modules existed (v1 flow).</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
      <Box code="M3" title="Story probing">
        <p>
          {m.probing.probes} probe(s) across {m.probing.questions} main questions
        </p>
        {m.probing.triggers.map((t, i) => (
          <p key={i} className="text-xs text-muted">
            • {t}
          </p>
        ))}
      </Box>
      <Box code="M2" title="Insights">
        <p>
          {m.insights.observations} observations · {m.insights.proposed} insights proposed
        </p>
        <p className="text-xs text-muted">
          {m.insights.accepted} accepted · {m.insights.edited} edited · {m.insights.rejected} rejected
        </p>
      </Box>
      <Box code="M1" title="How might we">
        {m.hmw ? (
          <>
            <p className="text-xs">{m.hmw.chosen || "(not chosen yet)"}</p>
            <p className="text-xs text-muted">
              {m.hmw.drafts} drafts ·{" "}
              {m.hmw.chosen_from === null ? "written by the user" : `from draft ${m.hmw.chosen_from + 1}${m.hmw.edited ? ", edited" : ", unedited"}`}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted">Not reached yet</p>
        )}
      </Box>
      <Box code="M4" title="Desirability only">
        <p>
          {m.desirability.flagged.length} of {m.desirability.ideas} generated ideas use feasibility words
        </p>
        {m.desirability.flagged.map((f) => (
          <p key={f.name} className="text-xs text-muted">
            • {f.name}: {f.terms.join(", ")}
          </p>
        ))}
      </Box>
    </div>
  );
}

interface LogEntry {
  id: string;
  timestamp: string;
  session_id: string;
  stage: string;
  phase?: string;
  mode?: string;
  checks?: Record<string, unknown>;
  prompt_id: string;
  prompt_version: string;
  prompt_file: string;
  model: string;
  mock?: boolean;
  served_by_model?: string;
  effort: string;
  attempt: number;
  ok: boolean;
  error?: string;
  stop_reason?: string;
  latency_ms?: number;
  usage?: { input_tokens: number; output_tokens: number };
  variables: Record<string, string>;
  system: string;
  user: string;
  output_raw?: string;
}

function pretty(raw?: string) {
  if (!raw) return "(no output)";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function LogView() {
  const sessionId = useSearchParams().get("sessionId");
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    api<LogEntry[]>(`/api/log${sessionId ? `?sessionId=${sessionId}` : ""}`).then(setEntries);
    if (sessionId) api<Session>(`/api/session?id=${sessionId}`).then(setSession).catch(() => {});
  }, [sessionId]);

  if (!entries) return <p>Loading…</p>;
  const tokensIn = entries.reduce((n, e) => n + (e.usage?.input_tokens ?? 0), 0);
  const tokensOut = entries.reduce((n, e) => n + (e.usage?.output_tokens ?? 0), 0);

  return (
    <div className="space-y-4">
      <div>
        <div className="kicker">Audit trail</div>
        <h1 className="display text-5xl mt-1">Run log</h1>
        <p className="text-sm text-muted">
          {sessionId ? (
            <>
              Session <code>{sessionId}</code> · <a className="underline hover:text-gold" href="/log">show all sessions</a>
            </>
          ) : (
            "All sessions"
          )}{" "}
          · {entries.length} calls · {tokensIn.toLocaleString()} input / {tokensOut.toLocaleString()} output tokens. Full
          data: <code>data/runlog.jsonl</code>
        </p>
      </div>
      {session && (
        <section className="space-y-2">
          <div className="flex items-baseline gap-3">
            <h2 className="display text-2xl">Module evidence</h2>
            <span className="text-xs text-muted">
              modules: {(session.modules ?? []).join(", ") || "none"} · technique: {session.technique ?? "mutation"}
            </span>
          </div>
          <Evidence m={sessionMetrics(session)} />
        </section>
      )}
      <div className="overflow-x-auto">
      <table className="w-full text-sm card p-0! overflow-hidden">
        <thead className="bg-surface-2 text-left text-xs uppercase tracking-wider text-muted">
          <tr>
            <th className="p-2">Time</th>
            <th className="p-2">Stage</th>
            <th className="p-2">Phase</th>
            <th className="p-2">Prompt</th>
            <th className="p-2">Attempt</th>
            <th className="p-2">Result</th>
            <th className="p-2">Tokens in/out</th>
            <th className="p-2">Latency</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <Fragment key={e.id}>
              <tr className="border-t border-line cursor-pointer hover:bg-surface-2" onClick={() => setOpen(open === e.id ? null : e.id)}>
                <td className="p-2 whitespace-nowrap">{new Date(e.timestamp).toLocaleString()}</td>
                <td className="p-2">
                  {e.stage}
                  {e.mock && <span className="chip ml-1 border-gold/40! text-gold!">demo</span>}
                </td>
                <td className="p-2 whitespace-nowrap">
                  {e.phase ? (
                    <>
                      {e.phase} <span className={e.mode === "play" ? "text-near" : "text-stretch"}>· {e.mode}</span>
                    </>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="p-2 font-mono">
                  {e.prompt_id} v{e.prompt_version}
                </td>
                <td className="p-2">{e.attempt}</td>
                <td className="p-2">{e.ok ? <span className="text-near">✓ ok</span> : <span className="text-far">✗ {e.error}</span>}</td>
                <td className="p-2">
                  {e.usage ? `${e.usage.input_tokens} / ${e.usage.output_tokens}` : "–"}
                </td>
                <td className="p-2">{e.latency_ms ? `${(e.latency_ms / 1000).toFixed(1)}s` : "–"}</td>
              </tr>
              {open === e.id && (
                <tr>
                  <td colSpan={8} className="p-3 bg-ocean/60 space-y-2">
                    <div className="text-xs text-muted">
                      id <code>{e.id}</code> · session <code>{e.session_id}</code> · file <code>prompts/{e.prompt_file}</code> ·
                      model <code>{e.model}</code>
                      {e.served_by_model && e.served_by_model !== e.model && <> (served by {e.served_by_model})</>} · effort {e.effort} · stop{" "}
                      {e.stop_reason ?? "–"}
                    </div>
                    {e.checks && (
                      <details open>
                        <summary className="cursor-pointer font-semibold">automatic checks</summary>
                        <pre className="whitespace-pre-wrap text-xs bg-ocean border border-line p-2 rounded">{JSON.stringify(e.checks, null, 2)}</pre>
                      </details>
                    )}
                    {(["system", "user"] as const).map((k) => (
                      <details key={k}>
                        <summary className="cursor-pointer font-semibold">{k} prompt (rendered)</summary>
                        <pre className="whitespace-pre-wrap text-xs bg-ocean border border-line p-2 rounded max-h-96 overflow-auto">{e[k]}</pre>
                      </details>
                    ))}
                    <details open>
                      <summary className="cursor-pointer font-semibold">output</summary>
                      <pre className="whitespace-pre-wrap text-xs bg-ocean border border-line p-2 rounded max-h-96 overflow-auto">{pretty(e.output_raw)}</pre>
                    </details>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export default function LogPage() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <LogView />
    </Suspense>
  );
}
