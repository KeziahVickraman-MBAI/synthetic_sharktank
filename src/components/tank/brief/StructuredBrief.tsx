"use client";
// Stage 1: the structured brief. Each field can be edited in place, and "View as JSON" shows
// the exact record every model receives.
import { useState } from "react";
import Link from "next/link";
import { Braces, Check, Copy, Lock, Pencil } from "lucide-react";
import { PROFILE_QUESTIONS } from "../../../../config/tank/questions";
import { briefJSON } from "@/lib/tank/brief";
import type { Brief } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { useTank } from "../TankProvider";

type TextField = "target_user" | "problem" | "context_of_use" | "budget" | "challenge";
const FIELDS: { field: TextField | "constraints"; label: string }[] = [
  { field: "target_user", label: "Who it is for" },
  { field: "problem", label: "The problem" },
  { field: "context_of_use", label: "Context of use" },
  { field: "constraints", label: "Constraints" },
  { field: "budget", label: "Budget" },
  { field: "challenge", label: "The challenge, in one sentence" },
];

function Field({ label, field, brief, locked }: { label: string; field: TextField | "constraints"; brief: Brief; locked: boolean }) {
  const { act } = useTank();
  const isList = field === "constraints";
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = `brief-${field}`;

  const start = () => {
    setText(isList ? brief.constraints.join("\n") : brief[field]);
    setError(null);
    setEditing(true);
  };
  const save = async () => {
    const value = isList
      ? text
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
      : text.trim();
    if (!isList && !value.length) return setError("This cannot be empty.");
    setBusy(true);
    setError(null);
    try {
      await act("update_brief", { brief: { [field]: value } }, { quiet: true, key: `update_brief:${field}` });
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <label htmlFor={editing ? id : undefined} className="dt-label block">
            {label}
          </label>
          {!editing &&
            (isList ? (
              brief.constraints.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-foam">
                  {brief.constraints.map((c, i) => (
                    <li key={i} className="break-words">
                      {c}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-mist">None given.</p>
              )
            ) : (
              <p className={field === "challenge" ? "mt-2 text-xl leading-snug font-semibold break-words text-foam" : "mt-2 break-words text-foam"}>{brief[field]}</p>
            ))}
        </div>
        {!locked && !editing && (
          <Button size="sm" variant="ghost" onClick={start} aria-label={`Edit: ${label}`}>
            <Pencil aria-hidden />
            Edit
          </Button>
        )}
      </div>
      {editing && (
        <div className="mt-3 space-y-3">
          <Textarea
            id={id}
            autoFocus
            rows={isList ? Math.max(4, brief.constraints.length + 1) : 3}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setEditing(false);
              // A list keeps Enter for new lines; a single value saves on Enter.
              if (e.key === "Enter" && !e.nativeEvent.isComposing && (isList ? e.metaKey || e.ctrlKey : !e.shiftKey)) {
                e.preventDefault();
                void save();
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" disabled={busy} onClick={save}>
              {busy ? "Saving…" : "Save"}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <span className="text-sm text-mist">{isList ? "One limit per line." : "Enter saves. Esc cancels."}</span>
          </div>
          {error && (
            <p role="alert" className="text-sm text-coral">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function JsonPanel({ brief }: { brief: Brief }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const json = briefJSON(brief);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(null), 2000);
  };
  return (
    <Panel id="brief-json" tone="solid" pad="none" className="min-w-0">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <p className="dt-label">The brief as JSON</p>
        <Button size="sm" variant="ghost" onClick={copy}>
          {copied === "yes" ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{copied === "yes" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}</span>
        </Button>
      </div>
      <pre className="dt-num max-h-[36rem] overflow-y-auto p-5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-mist-hi">{json}</pre>
      <p className="border-t border-line px-5 py-3 text-sm text-mist">This is exactly what every model receives.</p>
    </Panel>
  );
}

export default function StructuredBrief({ brief, locked, onEditAnswers }: { brief: Brief; locked: boolean; onEditAnswers: () => void }) {
  const { session } = useTank();
  const [showJson, setShowJson] = useState(false);
  return (
    <section aria-labelledby="brief-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="brief-title" className="text-2xl">
            Your structured brief
          </h2>
          <p className="mt-1 text-mist-hi">Every model receives this same brief.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" aria-expanded={showJson} aria-controls="brief-json" onClick={() => setShowJson((v) => !v)}>
            <Braces aria-hidden />
            {showJson ? "Hide the JSON" : "View as JSON"}
          </Button>
          {!locked && (
            <Button variant="ghost" onClick={onEditAnswers}>
              Edit my answers
            </Button>
          )}
        </div>
      </div>
      {locked && (
        <p className="flex items-start gap-2 text-[15px] text-mist-hi">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden />
          The brief is locked because ideas have been generated from it. Start a new session to change it.
        </p>
      )}
      <div className={showJson ? "workspace-stack grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]" : "dt-prose"}>
        {showJson && (
          <div className="min-w-0 lg:order-last">
            <JsonPanel brief={brief} />
          </div>
        )}
        <Panel pad="none" className="min-w-0 divide-y divide-line">
          {FIELDS.map((f) => (
            <Field key={f.field} {...f} brief={brief} locked={locked} />
          ))}
          {brief.profile && (
            <div className="p-5 sm:p-6">
              <p className="dt-label">Product profile</p>
              <dl className="mt-2 space-y-3">
                {PROFILE_QUESTIONS.filter((q) => brief.profile?.[q.id]).map((q) => (
                  <div key={q.id}>
                    <dt className="text-sm text-mist">{q.n}. {q.label}</dt>
                    <dd className="mt-0.5 break-words text-foam">{brief.profile![q.id]}</dd>
                  </div>
                ))}
              </dl>
              {!locked && <p className="mt-3 text-sm text-mist">Change these with &ldquo;Edit my answers&rdquo;, then rebuild.</p>}
            </div>
          )}
          <div className="p-5 text-[15px] text-mist-hi sm:p-6">
            <p className="dt-label">Filled in at stage 2</p>
            <p className="mt-2">
              <code className="dt-num text-sm text-foam">provocation</code> (your what-if): {brief.provocation ? `${brief.provocation.title}. ${brief.provocation.text}` : "empty until you pick a what-if card."}
            </p>
            <p className="mt-1">
              <code className="dt-num text-sm text-foam">persona</code>: {brief.persona ? `${brief.persona.name}.` : "empty unless you play the wild card (optional)."}
            </p>
            {!locked && (
              <p className="mt-2">
                <Link href={`/tank/${session.id}/play`} className="dt-link">
                  {brief.provocation ? "Change them in Explore" : "You fill these in next, in Explore"}
                </Link>
              </p>
            )}
          </div>
        </Panel>
      </div>
    </section>
  );
}
