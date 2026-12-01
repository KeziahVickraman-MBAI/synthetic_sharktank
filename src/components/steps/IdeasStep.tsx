"use client";
// THREE IDEAS: the reveal. Asks for the ideas slot on arrival and shows "Generating…"
// until it is filled, whether by the AI or by the operator.
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import IdeaCard from "../IdeaCard";
import Generating from "../Generating";
import { generate, patch, type StepProps } from "./common";

export default function IdeasStep({ session, onUpdate }: StepProps) {
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const asked = useRef(false);
  const ideas = session.ideas.filter((i) => i.status !== "replaced");

  function ask() {
    setError("");
    setWaiting(true);
    generate(session, "ideas")
      .then(onUpdate)
      .catch((e) => setError(e.message))
      .finally(() => setWaiting(false));
  }
  useEffect(() => {
    if (!asked.current && ideas.length === 0 && !session.pending) {
      asked.current = true;
      ask();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error)
    return (
      <p className="text-sm text-weak">
        {error}{" "}
        <button className="underline" onClick={ask}>
          Try again
        </button>
      </p>
    );
  if (waiting || session.pending?.slot === "ideas" || ideas.length === 0)
    return <Generating text="Exploring new product ideas for your store with four creative methods." />;

  return (
    <div className="space-y-6">
      <div>
        <div className="label">Three ideas</div>
        <h2 className="heading text-[2rem] sm:text-[40px] mt-1">Your product proposals</h2>
        <p className="text-sm text-slate mt-2 max-w-3xl">
          Answering: <span className="text-ink">{session.problem.text}</span>
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {ideas.map((i, n) => (
          <IdeaCard key={i.id} idea={i} number={n + 1} />
        ))}
      </div>
      <button className="btn-primary" onClick={() => patch(session, { action: "ideas_reviewed" }).then(onUpdate).catch((e) => setError(e.message))}>
        Choose your contenders
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
