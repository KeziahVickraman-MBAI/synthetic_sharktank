"use client";
import { Fragment, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";

interface LogEntry {
  id: string;
  timestamp: string;
  session_id: string;
  stage: string;
  condition?: string;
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

  useEffect(() => {
    api<LogEntry[]>(`/api/log${sessionId ? `?sessionId=${sessionId}` : ""}`).then(setEntries);
  }, [sessionId]);

  if (!entries) return <p>Loading…</p>;
  const tokensIn = entries.reduce((n, e) => n + (e.usage?.input_tokens ?? 0), 0);
  const tokensOut = entries.reduce((n, e) => n + (e.usage?.output_tokens ?? 0), 0);

  return (
    <div className="space-y-4">
      <div>
        <div className="label">Audit trail</div>
        <h1 className="heading text-[2rem] sm:text-[40px] mt-1">Run log</h1>
        <p className="text-sm text-slate">
          {sessionId ? (
            <>
              Session <code>{sessionId}</code> · <a className="underline hover:text-action" href="/log">show all sessions</a>
            </>
          ) : (
            "All sessions"
          )}{" "}
          · {entries.length} calls · {tokensIn.toLocaleString()} input / {tokensOut.toLocaleString()} output tokens. Full
          data: <code>data/runlog.jsonl</code>
        </p>
      </div>
      <div className="overflow-x-auto">
      <table className="w-full text-sm card p-0! overflow-hidden">
        <thead className="bg-paper text-left text-xs   text-slate">
          <tr>
            <th className="p-2">Time</th>
            <th className="p-2">Stage</th>
            <th className="p-2">Condition</th>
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
              <tr className="border-t border-rule cursor-pointer hover:bg-paper" onClick={() => setOpen(open === e.id ? null : e.id)}>
                <td className="p-2 whitespace-nowrap">{new Date(e.timestamp).toLocaleString()}</td>
                <td className="p-2">
                  {e.stage}
                  {e.mock && <span className="chip ml-1 border-action! text-action!">demo</span>}
                </td>
                <td className="p-2 whitespace-nowrap">{e.condition ?? "–"}</td>
                <td className="p-2 font-mono">
                  {e.prompt_id} v{e.prompt_version}
                </td>
                <td className="p-2">{e.attempt}</td>
                <td className="p-2">{e.ok ? <span className="text-strong font-medium">OK</span> : <span className="text-weak">Failed: {e.error}</span>}</td>
                <td className="p-2">
                  {e.usage ? `${e.usage.input_tokens} / ${e.usage.output_tokens}` : "–"}
                </td>
                <td className="p-2">{e.latency_ms ? `${(e.latency_ms / 1000).toFixed(1)}s` : "–"}</td>
              </tr>
              {open === e.id && (
                <tr>
                  <td colSpan={8} className="p-3 bg-ink/40 space-y-2">
                    <div className="text-xs text-slate">
                      id <code>{e.id}</code> · session <code>{e.session_id}</code> · file <code>prompts/{e.prompt_file}</code> ·
                      model <code>{e.model}</code>
                      {e.served_by_model && e.served_by_model !== e.model && <> (served by {e.served_by_model})</>} · effort {e.effort} · stop{" "}
                      {e.stop_reason ?? "–"}
                    </div>
                    {e.checks && (
                      <details open>
                        <summary className="cursor-pointer font-semibold">automatic checks</summary>
                        <pre className="whitespace-pre-wrap text-xs bg-sheet border border-rule p-2 rounded">{JSON.stringify(e.checks, null, 2)}</pre>
                      </details>
                    )}
                    {(["system", "user"] as const).map((k) => (
                      <details key={k}>
                        <summary className="cursor-pointer font-semibold">{k} prompt (rendered)</summary>
                        <pre className="whitespace-pre-wrap text-xs bg-sheet border border-rule p-2 rounded max-h-96 overflow-auto">{e[k]}</pre>
                      </details>
                    ))}
                    <details open>
                      <summary className="cursor-pointer font-semibold">output</summary>
                      <pre className="whitespace-pre-wrap text-xs bg-sheet border border-rule p-2 rounded max-h-96 overflow-auto">{pretty(e.output_raw)}</pre>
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
