"use client";
// SHARK PANEL: asks for the panel slot on arrival, shows the swirling sharks until it is
// filled (AI or operator), then the results.
import { useEffect, useRef, useState } from "react";
import { panelIdeas } from "@/lib/flow";
import SharksSwirling from "../SharksSwirling";
import PanelResults, { SharkBadge } from "../PanelResults";
import RubricPanel from "../Rubric";
import { SHARKS } from "../../../config/sharks";
import { generate, patch, type StepProps } from "./common";

export default function PanelStep({ session, onUpdate }: StepProps) {
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const asked = useRef(false);

  function ask() {
    setError("");
    setWaiting(true);
    generate(session, "panel")
      .then(onUpdate)
      .catch((e) => setError(e.message))
      .finally(() => setWaiting(false));
  }
  useEffect(() => {
    if (!asked.current && !session.panel && !session.pending) {
      asked.current = true;
      ask();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = session.panel && !waiting;

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker">Phase 2 · Shark Panel</div>
        <h2 className="display text-5xl mt-1">Face the Sharks</h2>
        <p className="text-sm text-muted mt-2">
          Judging: {panelIdeas(session).map((i) => i.name).join(" · ")}
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {SHARKS.map((s) => (
          <div key={s.id} className="card p-4!">
            <SharkBadge id={s.id} />
          </div>
        ))}
      </div>
      <RubricPanel />

      {error ? (
        <p className="text-sm text-far">
          {error}{" "}
          <button className="underline" onClick={ask}>
            Try again
          </button>
        </p>
      ) : ready ? (
        <>
          <PanelResults session={session} />
          <button className="btn-primary" onClick={() => patch(session, { action: "panel_reviewed" }).then(onUpdate).catch((e) => setError(e.message))}>
            Continue to Gate 3 →
          </button>
        </>
      ) : (
        <SharksSwirling text="The Sharks are circling your ideas, scoring each one on desirability, viability and feasibility." />
      )}
    </div>
  );
}
