"use client";
// Participant screen. Shows the current step; polls while an output is being
// generated. Ctrl+Shift+O opens the hidden operator view for this session.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";
import { currentStep } from "@/lib/flow";
import JourneyControls from "@/components/JourneyControls";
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

// The browser keeps its own copy of the session, so a reload works even when the
// server has no shared storage (e.g. Vercel without Redis). Newest copy wins.
const cacheKey = (id: string) => `sst:session:${id}`;
function readCache(id: string): Session | null {
  try {
    const raw = localStorage.getItem(cacheKey(id));
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}
function writeCache(s: Session) {
  try {
    localStorage.setItem(cacheKey(s.id), JSON.stringify(s));
  } catch {
    /* storage full or blocked: the app still works for this page view */
  }
}
const newer = (a: Session | null, b: Session | null) => (!a ? b : !b ? a : (a.updated_at ?? "") >= (b.updated_at ?? "") ? a : b);

/** Newest of the server's copy and this browser's copy. */
async function fetchBest(id: string): Promise<Session> {
  const server = await api<Session>(`/api/session?id=${id}`).catch(() => null);
  const best = newer(server, readCache(id));
  if (!best) throw new Error("This session is no longer available. Start a new one from the home page.");
  return best;
}

function StagePosition({ step }: { step: string }) {
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [step]);
  return null;
}

function SessionView() {
  const { id } = useParams<{ id: string }>();
  const [session, setSessionState] = useState<Session | null>(null);
  const [error, setError] = useState("");

  // Every update from the server is the newest version: keep it and cache it.
  const setSession = useCallback((s: Session) => {
    writeCache(s);
    setSessionState(s);
  }, []);
  const load = useCallback(() => fetchBest(id).then(setSession), [id, setSession]);

  useEffect(() => {
    let off = false;
    fetchBest(id)
      .then((s) => !off && setSession(s))
      .catch((e) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, [id, setSession]);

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

  if (error) return <p className="text-weak">{error}</p>;
  if (!session) return <p className="text-slate">Loading…</p>;

  const step = currentStep(session);
  const View = STEP_VIEW[step];
  return (
    <div className="space-y-6">
      <StagePosition step={step} />
      <div className="sticky top-0 z-20 bg-paper/95 py-2 backdrop-blur-sm">
        <ProgressBar session={session} current={step} />
        <JourneyControls session={session} onUpdate={setSession} />
      </div>
      {/* key: remount each step so its local state starts fresh */}
      <View key={`${step}:${session.events.filter(e => e.type === "action_undone").length}`} session={session} onUpdate={setSession} />
    </div>
  );
}

export default function SessionPage() {
  return (
    <Suspense fallback={<p className="text-slate">Loading…</p>}>
      <SessionView />
    </Suspense>
  );
}
