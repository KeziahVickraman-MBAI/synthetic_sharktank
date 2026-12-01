"use client";
// THREE IDEAS: the reveal. Asks for the ideas slot on arrival and shows "Generating…"
// until it is filled, whether by the AI or by the operator.
import { useEffect, useRef, useState } from "react";
import Gate2Step from "./Gate2Step";
import Generating from "../Generating";
import { generate, type StepProps } from "./common";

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

  return <Gate2Step session={session} onUpdate={onUpdate} />;
}
