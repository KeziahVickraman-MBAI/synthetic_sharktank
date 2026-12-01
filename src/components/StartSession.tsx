"use client";
// Starts a session. On the public home page the test condition comes from the URL
// (?condition=human|chatgpt|tool, default tool) so participants never see a picker.
// The researcher-facing "Score an idea" page keeps an explicit picker.
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Play } from "lucide-react";
import { api } from "@/lib/client";
import { CONDITIONS, type Condition, type Session } from "@/lib/schemas";

const FROM_URL: Record<string, Condition> = { human: "human_only", chatgpt: "chatgpt", tool: "our_tool" };

export function useUrlCondition(fallback: Condition): Condition {
  const p = useSearchParams().get("condition");
  return (p && FROM_URL[p]) || fallback;
}

async function create(body: object) {
  return api<Session>("/api/session", "POST", body);
}

/** Home: one clear start button; condition from the URL. */
export function StartButton({ enterDirectly = false }: { enterDirectly?: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const condition = useUrlCondition("our_tool");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kind = condition === "our_tool" ? "flow" : "score";

  async function start(demo = false) {
    if (!enterDirectly) {
      const next = new URLSearchParams(params.toString());
      if (demo) next.set("demo", "true");
      router.push(`/welcome?${next.toString()}`);
      return;
    }
    demo = demo || params.get("demo") === "true";
    setBusy(true);
    setError("");
    try {
      const s = await create(demo ? { kind: "flow", condition: "our_tool", demo: true } : { kind, condition });
      router.push(`/session/${s.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button className="btn-primary text-base px-6" disabled={busy} onClick={() => start()}>
          {busy ? "Opening your session…" : kind === "flow" ? (enterDirectly ? "Prepare my pitch" : "Start your pitch") : "Score your ideas"}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        {kind === "flow" && !enterDirectly && (
          <button className="link" disabled={busy} onClick={() => start(true)}>
            <Play className="h-4 w-4" aria-hidden />
            Try an example pitch
          </button>
        )}
      </div>
      {condition !== "our_tool" && (
        <p className="label">Test condition: {CONDITIONS.find((c) => c.id === condition)?.label} (set by link)</p>
      )}
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}

/** Researcher-facing picker (Score an idea page). */
export default function StartSession({ kind, initial }: { kind: Session["kind"]; initial: Condition }) {
  const router = useRouter();
  const urlCondition = useUrlCondition(initial);
  const [condition, setCondition] = useState<Condition>(urlCondition);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const s = await create({ kind, condition });
      router.push(`/session/${s.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4">
      <fieldset className="space-y-2">
        <legend className="label">Where did these ideas come from? (logged as the test condition)</legend>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <button key={c.id} type="button" aria-pressed={condition === c.id} className={`btn ${condition === c.id ? "btn-selected" : ""}`} onClick={() => setCondition(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>
      <button className="btn-primary" disabled={busy} onClick={start}>
        Score ideas
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
