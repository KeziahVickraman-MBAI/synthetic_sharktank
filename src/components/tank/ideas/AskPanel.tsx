"use client";
// Direct AI chat compares Claude or GPT answers against the same novelty baseline.
import { useEffect, useRef, useState } from "react";
import { MapPin, Sparkles } from "lucide-react";
import { MAX_QUESTION, baselineKey, defaultQuestion } from "@/lib/tank/ask";
import {
  ASK_MODELS,
  askModelLabel,
  type AskModelId,
  type TankSession,
} from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useTank } from "../TankProvider";
import ChatTyping from "../wait/ChatTyping";

export const ASK_COLOR = "#7c3aed";

/** `onSeeOnMap`: jump to the novelty × practicality chart with this run's answers picked out. */
export default function AskPanel({
  session,
  onSeeOnMap,
}: {
  session: TankSession;
  onSeeOnMap?: (runId: string) => void;
}) {
  const { status, call, busy } = useTank();
  const demo = session.mode === "demo";
  const states = status?.ask_models ?? [];
  const usable = (m: AskModelId) =>
    demo || !!states.find((s) => s.id === m)?.live;
  const [model, setModel] = useState<AskModelId>(
    () => ASK_MODELS.find(usable) ?? "claude",
  );
  const [question, setQuestion] = useState(() =>
    defaultQuestion(session.brief),
  );
  const [error, setError] = useState<string | null>(null);
  const asking = busy("ask");
  const key = baselineKey(session);
  const runs = [...(session.ask ?? [])].reverse();
  /** A run can be shown on the chart when it was placed against this session's yardstick. */
  const onMap = (r: (typeof runs)[number]) => !!r.engine && r.baseline_key === key && r.ideas.some((i) => i.x != null);
  const latest = runs[0] && onMap(runs[0]) ? runs[0] : null;

  // After a new answer arrives, bring the "See where this places on the map" button into view and
  // focus it, so the next step is one click (or Enter) away. Only after asking, not on page load.
  const seeButton = useRef<HTMLButtonElement>(null);
  const [jump, setJump] = useState(false);
  const ask = async () => {
    setError(null);
    try {
      await call("ask", { model, question }, { quiet: true, key: "ask" });
      setJump(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    const el = seeButton.current;
    if (!jump || !el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    el.focus({ preventScroll: true });
    setJump(false);
  }, [jump, latest?.id, asking]);

  return (
    <aside
      aria-labelledby="ask-title"
      className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4"
    >
      <div>
        <h3
          id="ask-title"
          className="flex items-center gap-2 font-semibold text-foam"
        >
          <Sparkles className="size-4 text-blue-600" aria-hidden />
          Try a direct AI chat
        </h3>
        <p className="mt-2 text-sm leading-5 text-mist-hi">
          Choose a model and ask. Compare its answers and novelty with your ideas.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Which model to ask"
        className="grid grid-cols-2 gap-2"
      >
        {ASK_MODELS.map((m) => {
          const st = states.find((s) => s.id === m);
          const ok = usable(m);
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={model === m}
              disabled={!ok}
              title={demo ? "Sample run: the answers are scripted" : st?.note}
              onClick={() => setModel(m)}
              className={cn(
                "min-h-10 min-w-0 rounded-lg border px-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                model === m
                  ? "border-foam bg-foam text-navy"
                  : "border-line-strong text-foam hover:bg-ocean",
              )}
            >
              {askModelLabel(m)}
              {/* The exact model that answers, from the server's status (e.g. claude-opus-5-5). */}
              {st?.model && (
                <span className={cn("ml-1.5 dt-num text-xs", model === m ? "text-navy/70" : "text-mist")}>
                  {st.model}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!demo &&
        states.length > 0 &&
        !states.find((s) => s.id === model)?.live && (
          <p className="text-xs text-coral">
            {states.find((s) => s.id === model)?.note}
          </p>
        )}

      <label htmlFor="ask-question" className="sr-only">
        Your question
      </label>
      <Textarea
        id="ask-question"
        rows={5}
        maxLength={MAX_QUESTION}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        className="min-h-36 resize-y text-sm leading-5"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="inline-flex min-h-10 items-center text-sm text-mist underline-offset-2 hover:underline"
          onClick={() => setQuestion(defaultQuestion(session.brief))}
        >
          Use my brief
        </button>
        <Button
          variant="primary"
          size="sm"
          className="min-h-10 px-4"
          disabled={asking || question.trim().length < 5 || !usable(model)}
          onClick={ask}
        >
          {asking ? `Asking ${askModelLabel(model)}…` : "Ask and compare"}
        </Button>
      </div>
      {asking && <ChatTyping model={askModelLabel(model)} />}
      {demo && (
        <p className="border-t border-blue-200/70 pt-3 text-xs leading-5 text-mist">
          Sample mode: all models return the same scripted answers.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {latest && onSeeOnMap && !asking && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 p-3" style={{ borderColor: ASK_COLOR, background: `${ASK_COLOR}0f` }}>
          <p className="text-sm text-foam">
            <span className="font-semibold">{askModelLabel(latest.model)} answered.</span> See how its {latest.ideas.length} answers compare with your ideas.
          </p>
          <Button ref={seeButton} size="sm" className="min-h-11 px-4 text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-offset-2" style={{ background: ASK_COLOR }} onClick={() => onSeeOnMap(latest.id)}>
            <MapPin aria-hidden /> See where this places on the map
          </Button>
        </div>
      )}

      {runs.length > 0 && (
        <ol
          className="space-y-3 border-t border-line pt-3"
          aria-label="Your questions so far"
        >
          {runs.map((r) => {
            const stale = r.engine && r.baseline_key !== key;
            return (
              <li key={r.id} className="space-y-1 text-sm">
                <p className="text-foam">
                  <span className="font-semibold">
                    {askModelLabel(r.model)}
                  </span>{" "}
                  <span className="text-xs text-mist">
                    ({r.demo ? "sample answers" : r.served_model})
                  </span>
                </p>
                <p
                  className="line-clamp-2 text-xs text-mist"
                  title={r.question}
                >
                  &ldquo;{r.question}&rdquo;
                </p>
                <ul className="space-y-0.5">
                  {r.ideas.map((i, k) => (
                    <li
                      key={k}
                      className="flex justify-between gap-2"
                      title={i.pitch}
                    >
                      <span className="text-mist-hi">{i.name}</span>
                      {i.x != null ? (
                        <span className="shrink-0 text-xs text-mist">
                          Novelty <span className="dt-num">{i.x}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-mist">
                          not placed
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {onSeeOnMap && onMap(r) && r !== latest && (
                  <button type="button" className="inline-flex min-h-10 items-center gap-1 text-xs font-medium underline-offset-2 hover:underline" style={{ color: ASK_COLOR }} onClick={() => onSeeOnMap(r.id)}>
                    <MapPin className="size-3.5" aria-hidden /> See on the map
                  </button>
                )}
                {r.note && <p className="text-xs text-mist">{r.note}</p>}
                {r.measured_on && (
                  <p className="text-xs text-mist">
                    Positions copied from the measurement of{" "}
                    {r.measured_on}; the embedding engine is not
                    running.
                  </p>
                )}
                {stale && (
                  <p className="text-xs text-mist">
                    Measured against an earlier set of ideas, so it is not on
                    the chart. Ask again to place it.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
