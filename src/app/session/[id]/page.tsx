"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";
import { currentStep, type StepId } from "@/lib/diamond";
import { MODULES, type ModuleId } from "../../../../config/modules";
import DoubleDiamond from "@/components/DoubleDiamond";
import IntakeStep from "@/components/IntakeStep";
import SummaryStep from "@/components/SummaryStep";
import InsightsStep from "@/components/InsightsStep";
import HmwStep from "@/components/HmwStep";
import IdeasStep from "@/components/IdeasStep";

function SessionView() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [viewing, setViewing] = useState<StepId | null>(null); // user clicked an earlier step
  const [error, setError] = useState("");

  useEffect(() => {
    api<Session>(`/api/session?id=${id}`).then(setSession).catch((e) => setError(e.message));
  }, [id]);

  const update = useCallback((s: Session) => {
    setSession(s);
    setViewing(null);
  }, []);

  if (error) return <p className="text-far">{error}</p>;
  if (!session) return <p className="text-muted">Loading…</p>;

  const reached = currentStep(session);
  const step = viewing ?? reached;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="kicker">Path {session.path}</span>
          <span>{session.path === "A" ? "Existing SME" : "Aspiring founder"}</span>
          <code>{session.id}</code>
          {session.mock && <span className="chip border-gold/40! text-gold!">demo</span>}
          {session.modules ? (
            session.modules.map((m) => (
              <span key={m} className="chip" title={`${MODULES[m as ModuleId]?.name}: ${MODULES[m as ModuleId]?.concept}`}>
                {MODULES[m as ModuleId]?.code ?? m}
              </span>
            ))
          ) : (
            <span className="chip" title="Created before modules existed (v1 flow)">v1 flow</span>
          )}
        </span>
        <Link href={`/log?sessionId=${session.id}`} className="hover:text-gold">
          Run log for this session →
        </Link>
      </div>
      <DoubleDiamond session={session} reached={reached} active={step} onSelect={(s) => setViewing(s === reached ? null : s)} />

      {step === "intake" && <IntakeStep session={session} onUpdate={update} readOnly={reached !== "intake"} />}
      {step === "summary" && <SummaryStep session={session} onUpdate={update} />}
      {step === "insights" && <InsightsStep session={session} onUpdate={update} />}
      {step === "hmw" && <HmwStep session={session} onUpdate={update} />}
      {step === "ideas" && <IdeasStep session={session} onUpdate={setSession} />}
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
