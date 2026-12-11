"use client";
// Beside the shelf chart: "Ask an AI yourself". Type a question the way you would in a chat window,
// pick Claude, GPT, GLM or Kimi, and the answers land on the chart as purple diamonds, measured
// exactly like the board's ideas (src/lib/tank/askServer.ts).
import { useState } from "react";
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
  boxOf: (x: number, y: number) => string;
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
      className="space-y-3 rounded-lg border border-line p-4"
    >
      <div>
        <h3
          id="ask-title"
          className="flex items-center gap-2 font-semibold text-foam"
        >
          <svg aria-hidden width="12" height="12" viewBox="-6 -6 12 12">
            <path d="M0 -5 L5 0 L0 5 L-5 0 Z" fill={ASK_COLOR} />
          </svg>
          Ask an AI yourself
        </h3>
        <p className="mt-1 text-sm text-mist-hi">
          Type a question the way you would in ChatGPT or Claude. The answers
          land on the chart as purple diamonds, measured the same way as our
          ideas.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Which model to ask"
        className="flex flex-wrap gap-1.5"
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
                "min-h-9 rounded-md border px-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45",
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
        className="text-sm"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="text-xs text-mist underline-offset-2 hover:underline"
          onClick={() => setQuestion(defaultQuestion(session.brief))}
        >
          Reset to the question from my brief
        </button>
        <Button
          variant="primary"
          size="sm"
          disabled={asking || question.trim().length < 5 || !usable(model)}
          onClick={ask}
        >
          {asking ? `Asking ${askModelLabel(model)}…` : "Ask and plot"}
        </Button>
      </div>
      {demo && (
        <p className="text-xs text-mist">
          Sample run: no model is called, so every model gives the same scripted
          answers. Connect a key for real ones.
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
                          <span className="dt-num">{i.y}</span> ·{" "}
                          {boxOf(i.x, i.y)}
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
