"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";
import Fin from "./Fin";

function Asked({ n, probe, children }: { n: number; probe?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex gap-3 ${probe ? "ml-6 border-l-2 border-near/40 pl-4" : ""}`}>
      <div
        className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border ${
          probe ? "border-near/50 text-near" : "border-gold/40 text-gold"
        }`}
      >
        <Fin className="h-4 w-4" />
      </div>
      <div className="flex-1">
        <div className={`text-[10px] uppercase tracking-[0.2em] ${probe ? "text-near" : "text-muted"}`}>
          {probe ? "Digging deeper · story probe" : `Question ${n}`}
        </div>
        {children}
      </div>
    </div>
  );
}

export default function IntakeStep({
  session,
  onUpdate,
  readOnly,
}: {
  session: Session;
  onUpdate: (s: Session) => void;
  readOnly: boolean;
}) {
  const { intake } = session;
  const q = intake.pending_question;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [hasIdea, setHasIdea] = useState<boolean | null>(intake.has_own_idea);
  const [ideaText, setIdeaText] = useState(intake.own_idea_text);
  const started = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);

  async function next(answer: string | null) {
    setBusy(true);
    setError("");
    try {
      const s = await api<Session>("/api/intake/next", "POST", { id: session.id, answer });
      setText("");
      setPicked([]);
      onUpdate(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Ask the first question automatically.
  useEffect(() => {
    if (!readOnly && !started.current && !intake.finished && !intake.pending_question) {
      started.current = true;
      next(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!readOnly) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [intake.turns.length, intake.finished, readOnly]);

  async function finishIntake() {
    setBusy(true);
    setError("");
    try {
      await api<Session>("/api/session", "PATCH", {
        id: session.id,
        action: "set_own_idea",
        has_own_idea: hasIdea,
        own_idea_text: hasIdea ? ideaText : "",
      });
      onUpdate(await api<Session>("/api/intake/summary", "POST", { id: session.id }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  function submitAnswer() {
    if (!q) return;
    if (q.input_type === "text") return next(text);
    const parts = [...picked];
    if (text.trim()) parts.push(`Other: ${text.trim()}`);
    return next(parts.join("; "));
  }

  const toggle = (opt: string) => {
    if (q?.input_type === "choice") setPicked([opt]);
    else setPicked((p) => (p.includes(opt) ? p.filter((x) => x !== opt) : [...p, opt]));
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="kicker">Pre-pitch interview</div>
        <h2 className="display text-5xl mt-1">Before you face the sharks</h2>
        <p className="text-muted text-sm mt-2">About 6–10 short questions. Skip anything you&apos;d rather not answer.</p>
      </div>

      {session.path === "B" && (
        <div role="note" className="rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm text-gold-soft">
          <strong>Note:</strong> Describe your experience in general terms. Do not enter confidential or classified
          information from your work.
        </div>
      )}

      <div className="space-y-5">
        {intake.turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <Asked n={i + 1} probe={t.q.is_probe}>
              <p>{t.q.question}</p>
            </Asked>
            <div className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-tr-sm border border-gold/30 bg-gold/10 px-4 py-2 text-sm">
                {t.answer ?? <em className="text-muted">skipped</em>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {!readOnly && q && (
        <div className="card space-y-4 border-gold/50">
          <Asked n={intake.turns.length + 1} probe={q.is_probe}>
            <p className="text-xl">{q.question}</p>
            {q.why_asking && <p className="text-xs text-muted mt-1">Why we ask: {q.why_asking}</p>}
          </Asked>

          {q.input_type !== "text" && (
            <div className="flex flex-wrap gap-2">
              {q.options.map((opt) => (
                <button key={opt} onClick={() => toggle(opt)} className={`btn ${picked.includes(opt) ? "btn-selected" : ""}`}>
                  {q.input_type === "multi_choice" && <span>{picked.includes(opt) ? "✓" : "+"}</span>}
                  {opt}
                </button>
              ))}
            </div>
          )}
          <textarea
            className="input"
            rows={q.input_type === "text" ? 3 : 1}
            placeholder={q.input_type === "text" ? "Your answer" : "Other / add detail (optional)"}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              className="btn-primary"
              disabled={busy || (q.input_type === "text" ? !text.trim() : picked.length === 0 && !text.trim())}
              onClick={submitAnswer}
            >
              Next →
            </button>
            <button className="btn" disabled={busy} onClick={() => next(null)}>
              Skip
            </button>
          </div>
        </div>
      )}

      {!readOnly && intake.finished && (
        <div className="card space-y-4 border-gold/50">
          <Asked n={intake.turns.length + 1}>
            <p className="text-xl">Do you already have an idea you want to develop?</p>
            <p className="text-xs text-muted mt-1">If yes, it enters the Tank alongside the AI ideas.</p>
          </Asked>
          <div className="flex gap-2">
            <button className={`btn ${hasIdea === true ? "btn-selected" : ""}`} onClick={() => setHasIdea(true)}>
              Yes
            </button>
            <button className={`btn ${hasIdea === false ? "btn-selected" : ""}`} onClick={() => setHasIdea(false)}>
              No
            </button>
          </div>
          {hasIdea && (
            <textarea
              className="input"
              rows={4}
              placeholder="Describe your idea in a few sentences."
              value={ideaText}
              onChange={(e) => setIdeaText(e.target.value)}
            />
          )}
          <button
            className="btn-primary"
            disabled={busy || hasIdea === null || (hasIdea && !ideaText.trim())}
            onClick={finishIntake}
          >
            Continue to summary →
          </button>
        </div>
      )}

      {busy && <p className="text-sm text-gold animate-pulse">The sharks are circling…</p>}
      {error && (
        <p className="text-sm text-far">
          {error}{" "}
          <button className="underline" onClick={() => (q ? submitAnswer() : next(null))}>
            Try again
          </button>
        </p>
      )}
      {readOnly && intake.has_own_idea && (
        <div className="card text-sm">
          <span className="kicker">Your own idea</span>
          <p className="mt-1">{intake.own_idea_text}</p>
        </div>
      )}
      <div ref={bottom} />
    </div>
  );
}
