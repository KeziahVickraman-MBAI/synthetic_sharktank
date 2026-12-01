"use client";
// SHARK PANEL: asks for the panel slot on arrival, shows the swirling sharks until it is
// filled (AI or operator), then the results (verdict first), the Gate 3 action, and the
// personas and rubric as reference at the bottom.
import { ArrowRight, ChevronDown } from "lucide-react";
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
    <div className="space-y-12">
      {ready ? (
        <>
          <PanelResults session={session} />
          <div className="space-y-2 border-t border-rule pt-6">
            <button className="btn-primary" onClick={() => patch(session, { action: "panel_reviewed" }).then(onUpdate).catch((e) => setError(e.message))}>
              Choose your product
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
            <p className="text-sm text-slate">The panel has weighed in. Accept its pick or choose another product.</p>
            {error && <p className="text-sm text-weak">{error}</p>}
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div>
            <div className="label">The judging room</div>
            <h2 className="heading text-[2rem] sm:text-[40px] mt-1">Face the Sharks</h2>
            <p className="text-sm text-slate mt-2">Judging: {panelIdeas(session).map((i) => i.name).join(" · ")}</p>
          </div>
          {error ? (
            <p className="text-sm text-weak">
              {error}{" "}
              <button className="underline" onClick={ask}>
                Try again
              </button>
            </p>
          ) : (
            <SharksSwirling text="The panel is reviewing customer demand, business potential and how each product could be delivered." />
          )}
        </div>
      )}

      {/* Reference */}
      <div className="space-y-3">
        <MeetTheSharks />
        <RubricPanel />
      </div>
    </div>
  );
}

function MeetTheSharks() {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-xl border border-rule bg-sheet">
      <button aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left" onClick={() => setOpen(!open)}>
        <span>
          <span className="font-semibold">Meet the Sharks</span>
          <span className="ml-2 text-sm text-slate">Who is judging, and what each one looks for.</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="grid gap-5 border-t border-rule px-5 py-4 md:grid-cols-3">
          {SHARKS.map((s) => (
            <SharkBadge key={s.id} id={s.id} />
          ))}
        </div>
      )}
    </section>
  );
}
