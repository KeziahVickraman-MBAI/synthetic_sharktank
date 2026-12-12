"use client";
// Beside the shelf chart: "Try a direct AI chat". Type a question the way you would in a chat window,
// pick Claude, GPT, GLM or Kimi, and the answers land on the chart as purple diamonds, measured
// exactly like the board's ideas (src/lib/tank/askServer.ts).
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { shelfProduct } from "../../../../config/tank/shelf";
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
import { checkedOn } from "./ShelfCheck";

export const ASK_COLOR = "#7c3aed";

export default function AskPanel({
  session,
  boxOf,
}: {
  session: TankSession;
  boxOf?: (x: number, y: number) => string; // the two-axis chart passes its box names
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

  const ask = async () => {
    setError(null);
    try {
      await call("ask", { model, question }, { quiet: true, key: "ask" });
    } catch (e) {
      setError((e as Error).message);
    }
  };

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
          Choose a model and ask. Its answers appear as purple diamonds.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Which model to ask"
        className="grid grid-cols-4 gap-2"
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
          {asking ? `Asking ${askModelLabel(model)}…` : "Ask and plot"}
        </Button>
      </div>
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
                      title={`${i.pitch}${i.nearest ? ` Closest product: ${shelfProduct(i.nearest)?.name ?? i.nearest}.` : ""}`}
                    >
                      <span className="text-mist-hi">{i.name}</span>
                      {i.x != null && i.y != null ? (
                        <span className="shrink-0 text-xs text-mist">
                          <span className="dt-num">{i.x}</span>,{" "}
                          <span className="dt-num">{i.y}</span>
                          {boxOf ? ` · ${boxOf(i.x, i.y)}` : ""}
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-mist">
                          not placed
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {r.note && <p className="text-xs text-mist">{r.note}</p>}
                {r.measured_on && (
                  <p className="text-xs text-mist">
                    Positions copied from the measurement of{" "}
                    {checkedOn(r.measured_on)}; the embedding engine is not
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
