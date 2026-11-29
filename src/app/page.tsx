"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import type { PathId, Session } from "@/lib/schemas";
import { PHASES, TONE_TEXT, type PhaseId } from "@/lib/diamond";
import { MODULES, TECHNIQUE, activeModules } from "../../config/modules";

interface SessionRow {
  id: string;
  path: PathId;
  created_at: string;
  ideas: number;
  mock: boolean;
  modules: string[] | null;
}

// The double diamond (spec part 1c). Stages per phase; live = built in this round.
const FLOW: Record<PhaseId, { title: string; text: string; live: boolean }[]> = {
  discover: [
    { title: "Intake", text: "An adaptive interview that digs into vague answers.", live: true },
    { title: "Insights", text: "What you said vs what it might mean. You judge.", live: true },
    { title: "Context", text: "Singapore market data, every claim tagged.", live: false },
  ],
  define: [{ title: "How might we", text: "Agree on the one problem worth solving.", live: true }],
  develop: [{ title: "Mutation", text: "Your business model, mutated from NEAR to FAR.", live: true }],
  deliver: [
    { title: "The Tank", text: "Ideas face a panel of AI sharks.", live: false },
    { title: "Revision", text: "Losers come back stronger.", live: false },
    { title: "Prototype", text: "Winners get a pilot plan.", live: false },
  ],
};
const HALF: Record<PhaseId, string> = {
  discover: "0,60 197,3 197,117",
  define: "203,3 400,60 203,117",
  develop: "400,60 597,3 597,117",
  deliver: "603,3 800,60 603,117",
};


export default function Home() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    api<SessionRow[]>("/api/session").then(setSessions).catch(() => {});
  }, []);

  async function start(path: PathId) {
    setBusy(true);
    setError("");
    try {
      const s = await api<Session>("/api/session", "POST", { path });
      router.push(`/session/${s.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-20">
      {/* Hero */}
      <section className="text-center space-y-8 pt-10">
        <div className="kicker">Singapore · Ideas under pressure</div>
        <h1 className="display text-6xl sm:text-8xl">
          Step into <span className="text-gold">the Tank</span>
        </h1>
        <p className="text-xl text-ink/90">Do you run a business, or are you starting one?</p>

        <div className="grid gap-4 sm:grid-cols-2 max-w-3xl mx-auto text-left">
          {[
            { path: "A" as PathId, kicker: "Path A", title: "I run a business", text: "Grow or reinvent an existing SME. Example: an online hardware seller." },
            { path: "B" as PathId, kicker: "Path B", title: "I'm starting one", text: "Turn your skills into a venture. Example: a cybersecurity professional using AI." },
          ].map((d) => (
            <button
              key={d.path}
              disabled={busy}
              onClick={() => start(d.path)}
              className="card group text-left transition hover:border-gold hover:shadow-[0_0_40px_-12px_rgb(232_181_74/0.5)] disabled:opacity-50"
            >
              <div className="kicker">{d.kicker}</div>
              <div className="display text-4xl mt-2 group-hover:text-gold">{d.title}</div>
              <p className="text-sm text-muted mt-2">{d.text}</p>
              <div className="mt-4 text-sm text-gold opacity-0 transition group-hover:opacity-100">Enter →</div>
            </button>
          ))}
        </div>
        {error && <p className="text-far text-sm">{error}</p>}
      </section>

      {/* The flow: double diamond */}
      <section className="space-y-8">
        <div className="text-center">
          <div className="kicker">How it works</div>
          <h2 className="display text-4xl mt-2">Two diamonds. Open up, then narrow down. Twice.</h2>
          <p className="text-sm text-muted mt-2 max-w-2xl mx-auto">
            First we open up the problem and narrow it to one. Then we open up solutions and narrow them to the best. The AI
            plays in the open phases and gets strict in the narrow ones.
          </p>
        </div>
        <svg viewBox="0 0 800 120" className="w-full h-16 sm:h-24" aria-hidden="true">
          {PHASES.map((p) => (
            <polygon
              key={p.id}
              points={HALF[p.id]}
              strokeWidth={2}
              strokeLinejoin="round"
              className={p.mode === "diverge" ? "fill-near/15 stroke-near/70" : "fill-stretch/15 stroke-stretch/70"}
            />
          ))}
        </svg>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 -mt-4">
          {PHASES.map((p) => (
            <li key={p.id} className="card p-4! space-y-3">
              <div>
                <div className={`display text-3xl ${p.mode === "diverge" ? "text-near" : "text-stretch"}`}>{p.label}</div>
                <div className="text-[10px] uppercase tracking-[0.15em] text-muted">
                  {p.mode} · {TONE_TEXT[p.tone].label}
                </div>
              </div>
              <ul className="space-y-2">
                {FLOW[p.id].map((st) => (
                  <li key={st.title} className={st.live ? "" : "opacity-50"}>
                    <div className="flex items-center gap-2">
                      <span className="display text-lg">{st.title}</span>
                      {!st.live && <span className="chip text-[10px]">next round</span>}
                    </div>
                    <p className="text-xs text-muted">{st.text}</p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <p className="text-center text-xs text-muted">
          Active modules this round:{" "}
          {activeModules().map((m) => (
            <span key={m} className="chip mx-0.5" title={MODULES[m].concept}>
              {MODULES[m].code} {MODULES[m].name}
            </span>
          ))}{" "}
          · technique: <code>{TECHNIQUE}</code>
        </p>
      </section>

      {/* Previous sessions */}
      {sessions.length > 0 && (
        <section className="max-w-3xl mx-auto space-y-3">
          <div className="kicker">Previous sessions</div>
          <ul className="card p-0! divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/session/${s.id}`} className="flex justify-between gap-4 px-5 py-3 text-sm hover:bg-surface-2">
                  <span className="flex items-center gap-2">
                    <code className="text-muted">{s.id}</code>
                    <span>Path {s.path}</span>
                    {s.mock && <span className="chip border-gold/40! text-gold!">demo</span>}
                    {!s.modules && <span className="chip">v1 flow</span>}
                  </span>
                  <span className="text-muted">
                    {s.ideas} ideas · {new Date(s.created_at).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
