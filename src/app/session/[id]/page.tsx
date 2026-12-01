"use client";
// Participant screen. Shows the current step; polls while an output is being
// generated. Ctrl+Shift+O opens the hidden operator view for this session.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";
import { currentStep } from "@/lib/flow";
import ProgressBar from "@/components/ProgressBar";
import QuestionsStep from "@/components/steps/QuestionsStep";
import Gate1Step from "@/components/steps/Gate1Step";
import IdeasStep from "@/components/steps/IdeasStep";
import Gate2Step from "@/components/steps/Gate2Step";
import EntryStep from "@/components/steps/EntryStep";
import PanelStep from "@/components/steps/PanelStep";
import Gate3Step from "@/components/steps/Gate3Step";
import FinalStep from "@/components/steps/FinalStep";

const STEP_VIEW = {
  questions: QuestionsStep,
  gate1: Gate1Step,
  ideas: IdeasStep,
  gate2: Gate2Step,
  entry: EntryStep,
  panel: PanelStep,
  gate3: Gate3Step,
  final: FinalStep,
};

function SessionView() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Session>(`/api/session?id=${id}`).then(setSession), [id]);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  // While an output is pending (operator mode), poll until it arrives.
  const pending = !!session?.pending;
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => load().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [pending, load]);

  // Hidden shortcut for the Wizard-of-Oz operator.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "o") window.open(`/operator/${id}`, "_blank");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id]);

  if (error) return <p className="text-far">{error}</p>;
  if (!session) return <p className="text-muted">Loading…</p>;

  const step = currentStep(session);
  const View = STEP_VIEW[step];
  return (
    <div className="space-y-10">
      <ProgressBar session={session} current={step} />
      {/* key: remount each step so its local state starts fresh */}
      <View key={step} session={session} onUpdate={setSession} />
    </div>
  );
}

export default function SessionPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <SessionView />
    </Suspense>
  );
}
