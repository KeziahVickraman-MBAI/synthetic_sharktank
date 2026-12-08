"use client";
// Stage 3: three models, two sets. BASELINE is the brief asked plainly; PLATFORM is the same brief
// plus the rule-break, the persona and a forced distant analogy. One button starts every lane and
// both sets; each cell fills in as its call returns, and a failed cell can be retried on its own.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { Play, RotateCcw } from "lucide-react";
import { lockReason } from "@/lib/tank/flow";
import { PROVIDERS, type GenRun, type Idea, type IdeaSet, type ProviderId } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/components/ui/motion";
import { Panel, PanelLabel, PanelTitle } from "@/components/ui/panel";
import { Sonar } from "@/components/ui/sonar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import IdeaCard from "./IdeaCard";

const INTRO = "Each model gets your brief twice: once asked plainly, and once with your rule-break, your persona and a forced analogy. Then you compare what comes back.";
const SETS: { id: IdeaSet; label: string; given: string }[] = [
  { id: "baseline", label: "Baseline", given: "The brief only" },
  { id: "platform", label: "Platform", given: "The brief + rule-break + persona + forced analogy" },
];
const STALE_MS = 5 * 60_000; // the server treats a pending run older than this as lost
const keyOf = (provider: ProviderId, set: IdeaSet) => `gen:${provider}:${set}`;

type Cell =
  | { kind: "done"; run: GenRun }
  | { kind: "running"; since: number | null }
  | { kind: "error"; message: string }
  | { kind: "off"; note: string }
  | { kind: "idle" };

/** A clock that ticks once a second while something is running. */
function useNow(active: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export default function GenerateScreen() {
  const { session, status, call, busy } = useTank();
  const [started, setStarted] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [order, setOrder] = useState("model");
  const brief = session.brief;
  const locked = lockReason("generate", session);
  const demo = session.mode === "demo";
  const novelty = session.novelty;

  /** Can this lane be called now? null = still checking the connection. */
  const usable = (id: ProviderId): boolean | null => (demo ? true : status ? !!status.providers.find((p) => p.id === id)?.live : null);
  const noteOf = (id: ProviderId) => (demo ? "Scripted sample output. No model is called." : (status?.providers.find((p) => p.id === id)?.note ?? "Checking the connection."));

  const pendingSince = (run: GenRun) => Date.parse(run.started_at);
  const anyRunning = PROVIDERS.some((p) => SETS.some((s) => busy(keyOf(p.id, s.id)))) || session.runs.some((r) => r.status === "pending");
  const now = useNow(anyRunning);

  function cellOf(provider: ProviderId, set: IdeaSet): Cell {
    const key = keyOf(provider, set);
    const run = session.runs.find((r) => r.provider === provider && r.set === set);
    if (run?.status === "ok") return { kind: "done", run };
    if (run?.status === "pending") {
      if (!busy(key) && now - pendingSince(run) > STALE_MS) return { kind: "error", message: "This run stopped answering. It may have been interrupted." };
      return { kind: "running", since: pendingSince(run) };
    }
    if (busy(key)) return { kind: "running", since: started[key] ?? null };
    if (run?.status === "error") return { kind: "error", message: run.error ?? "The model call failed." };
    if (failed[key]) return { kind: "error", message: failed[key] };
    if (usable(provider) === false) return { kind: "off", note: noteOf(provider) };
    return { kind: "idle" };
  }

  function run(provider: ProviderId, set: IdeaSet, force = false) {
    const key = keyOf(provider, set);
    setStarted((m) => ({ ...m, [key]: Date.now() }));
    setFailed((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== key)));
    call("generate", { provider, set, ...(force ? { force: true } : {}) }, { key, quiet: true }).catch((e: Error) => setFailed((m) => ({ ...m, [key]: e.message || "Something went wrong." })));
  }

  const waiting = PROVIDERS.flatMap((p) => SETS.map((s) => ({ provider: p.id, set: s.id }))).filter((c) => usable(c.provider) && cellOf(c.provider, c.set).kind === "idle");
  const release = () => waiting.forEach((c) => run(c.provider, c.set));
  const untouched = session.runs.length === 0 && !anyRunning && Object.keys(failed).length === 0;

  const generated = useMemo(() => session.ideas.filter((i) => i.op === "generate"), [session.ideas]);
  /** The forced domain of each platform idea, from its run. */
  const domainOf = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of session.runs) r.idea_ids.forEach((id, k) => r.analogy_domains[k] && (map[id] = r.analogy_domains[k]));
    return map;
  }, [session.runs]);
  const ideasOf = (provider: ProviderId, set: IdeaSet) => generated.filter((i) => i.provider === provider && i.set === set);
  const byRarity = useMemo(() => [...generated].sort((a, b) => (novelty?.points[a.id]?.rank ?? 9999) - (novelty?.points[b.id]?.rank ?? 9999)), [generated, novelty]);

  if (!brief || locked)
    return (
      <div className="space-y-12">
        <StageHeader stage="generate" intro={INTRO} />
        <Panel className="dt-prose">
          <p>{locked ?? "Confirm your brief first."}</p>
          <Button asChild variant="primary" className="mt-4">
            <Link href={`/tank/${session.id}/${brief ? "play" : "brief"}`}>{brief ? "Go to Play" : "Go to the brief"}</Link>
          </Button>
        </Panel>
        <StageNext from="generate" />
      </div>
    );

  const elapsed = (since: number | null) => (since && now ? `${Math.max(0, Math.round((now - since) / 1000))} s` : "");
  const seeded = generated.some((i) => i.seed);

  function renderCell(provider: ProviderId, set: IdeaSet) {
    const cell = cellOf(provider, set);
    const label = PROVIDERS.find((p) => p.id === provider)!.label;
    const pendingRun = session.runs.find((r) => r.provider === provider && r.set === set);
    const ideas = ideasOf(provider, set);
    return (
      <div className="min-w-0 space-y-3">
        <p className="flex flex-wrap items-center gap-2">
          <span className="dt-label">{set === "baseline" ? "Baseline" : "Platform"}</span>
          <span className="text-xs text-mist">
            {cell.kind === "done" ? `Done · ${ideas.length} ideas` : cell.kind === "running" ? "Running" : cell.kind === "error" ? "Failed" : cell.kind === "off" ? "Not connected" : "Not started"}
          </span>
        </p>
        {set === "platform" && pendingRun && pendingRun.analogy_domains.length > 0 && (
          <p className="text-sm text-mist-hi">Forced to borrow from: {pendingRun.analogy_domains.join(" · ")}</p>
        )}
        {cell.kind === "running" && (
          <Panel tone="inset" pad="sm">
            <Sonar label={set === "baseline" ? `Asking ${label} the plain question.` : `Asking ${label} with the rule-break, the persona and three forced analogies.`} detail={demo ? undefined : "A local model can take a minute or two."} />
            <p className="dt-num text-center text-sm text-mist-hi" aria-hidden>
              {elapsed(cell.since)}
            </p>
          </Panel>
        )}
        {cell.kind === "error" && (
          <Panel tone="inset" pad="sm" role="alert">
            <p className="text-[15px] text-coral">{cell.message}</p>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => run(provider, set, true)}>
              <RotateCcw aria-hidden />
              Retry
            </Button>
          </Panel>
        )}
        {cell.kind === "off" && <p className="text-sm text-mist">This lane is skipped in a live run until it is connected.</p>}
        {cell.kind === "idle" && !untouched && usable(provider) && (
          <Button size="sm" variant="secondary" onClick={() => run(provider, set)}>
            <Play aria-hidden />
            Run this set
          </Button>
        )}
        {ideas.length > 0 && (
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
            {ideas.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} domain={domainOf[idea.id]} />
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  const base = novelty?.sets.baseline;
  const plat = novelty?.sets.platform;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-12">
        <StageHeader stage="generate" intro={INTRO} />

        {/* ---------- what each set is given ---------- */}
        <section aria-label="What each set is given" className="grid gap-6 lg:grid-cols-2">
          <Panel>
            <PanelLabel>Baseline</PanelLabel>
            <PanelTitle className="mt-2">The brief only</PanelTitle>
            <p className="mt-2 text-[15px] text-mist-hi">Each model gets your brief and one plain request: &ldquo;Suggest 3 new physical product ideas for this brief.&rdquo; Nothing else.</p>
            <dl className="mt-4 space-y-2 text-sm">
              {[
                ["Target user", brief.target_user],
                ["Problem", brief.problem],
                ["Context of use", brief.context_of_use],
                ["Constraints", brief.constraints.join("; ") || "(none given)"],
                ["Budget", brief.budget],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="dt-label">{k}</dt>
                  <dd className="mt-0.5 text-foam">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel>
            <PanelLabel>Platform</PanelLabel>
            <PanelTitle className="mt-2">The same brief, plus three pushes</PanelTitle>
            <p className="mt-2 text-[15px] text-mist-hi">Each model gets the same brief, and is told to steer away from the most common answer using all of these.</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="dt-label">+ Your rule-break</dt>
                <dd className="mt-0.5 text-foam">{brief.provocation ? `${brief.provocation.title}: ${brief.provocation.text}` : "None chosen."}</dd>
              </div>
              <div>
                <dt className="dt-label">+ Your persona</dt>
                <dd className="mt-0.5 text-foam">{brief.persona ? `${brief.persona.name}. ${brief.persona.lens}` : "None chosen. This lens is skipped."}</dd>
              </div>
              <div>
                <dt className="dt-label">+ A forced distant analogy</dt>
                <dd className="mt-0.5 text-foam">One per idea, from a field far from consumer products (railway signalling, tide pools, bell-ringing). Picked at random by the platform, not by the model.</dd>
              </div>
            </dl>
          </Panel>
        </section>

        {/* ---------- the launch ---------- */}
        {(untouched || waiting.length > 0) && (
          <Panel tone="solid" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-mist-hi">
              {!demo && !status
                ? "Checking which models are connected."
                : waiting.length === 0
                  ? "No model is connected right now, so nothing can run."
                  : demo
                    ? "This is a demo run: all three lanes answer with scripted sample ideas."
                    : `${new Set(waiting.map((w) => w.provider)).size} of 3 models connected. Each will be asked twice.`}
            </p>
            <Button variant="primary" size="lg" disabled={waiting.length === 0} onClick={release}>
              <Play aria-hidden />
              {untouched ? "Release the models" : "Run the remaining sets"}
            </Button>
          </Panel>
        )}

        {/* ---------- the readout ---------- */}
        {generated.length > 0 && (
          <Panel tone="solid">
            <PanelLabel>How far apart the ideas are</PanelLabel>
            {novelty && base && plat ? (
              <>
                <dl className="mt-3 grid gap-4 sm:grid-cols-3">
                  {[
                    ["Baseline diversity", base.diversity.toFixed(3)],
                    ["Platform diversity", plat.diversity.toFixed(3)],
                    ["Uplift", novelty.uplift === null ? "–" : `× ${novelty.uplift.toFixed(2)}`],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-sm text-mist">{k}</dt>
                      <dd className="dt-num mt-1 text-2xl font-semibold text-foam">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-sm text-mist-hi">
                  Diversity is the average distance between two ideas in the same set (0 means identical).{" "}
                  {novelty.uplift === null
                    ? ""
                    : novelty.uplift >= 1
                      ? `The platform ideas sit ${novelty.uplift.toFixed(1)} times further apart than the baseline ideas.`
                      : "This time the platform ideas sit closer together than the baseline ideas."}{" "}
                  Measured with {novelty.engine}.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-mist-hi">{anyRunning ? "Measured once every set is back." : "Not measured yet. The distance between ideas is measured as soon as both sets are in."}</p>
            )}
          </Panel>
        )}

        {/* ---------- the lanes ---------- */}
        {!untouched && (
          <Tabs value={order} onValueChange={setOrder}>
            <TabsList aria-label="Order of the ideas">
              <TabsTrigger value="model">By model</TabsTrigger>
              <TabsTrigger value="rarity" disabled={!novelty}>
                Rarest first
              </TabsTrigger>
            </TabsList>
            <TabsContent value="model" className="space-y-10">
              {PROVIDERS.map((p) => {
                const lane = novelty?.models.find((m) => m.provider === p.id);
                const off = usable(p.id) === false && !session.runs.some((r) => r.provider === p.id);
                return (
                  <section key={p.id} aria-label={p.label} className="space-y-4 border-t border-line pt-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <ModelChip provider={p.id} demo={demo} />
                      <span className="dt-num text-xs text-mist">{demo ? "scripted" : (status?.providers.find((x) => x.id === p.id)?.model ?? "")}</span>
                      {lane?.baseline && lane.platform && (
                        <span className="dt-num text-xs text-mist-hi">
                          diversity {lane.baseline.diversity.toFixed(3)} → {lane.platform.diversity.toFixed(3)}
                        </span>
                      )}
                    </div>
                    {off ? (
                      <p className="text-[15px] text-mist-hi">
                        <Badge tone="neutral" className="mr-2">
                          Not connected
                        </Badge>
                        {noteOf(p.id)}
                      </p>
                    ) : (
                      <div className="grid gap-6 lg:grid-cols-2">
                        {renderCell(p.id, "baseline")}
                        {renderCell(p.id, "platform")}
                      </div>
                    )}
                  </section>
                );
              })}
            </TabsContent>
            <TabsContent value="rarity">
              <p className="mb-4 text-sm text-mist-hi">Every idea from both sets, the rarest first: rank 1 sits furthest from its nearest neighbours.</p>
              <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-2">
                {byRarity.map((idea: Idea) => (
                  <IdeaCard key={idea.id} idea={idea} domain={domainOf[idea.id]} rank={novelty?.points[idea.id]?.rank ?? null} showLane />
                ))}
              </motion.div>
            </TabsContent>
          </Tabs>
        )}

        {untouched && !demo && status && (
          <motion.ul variants={rise} initial="hidden" animate="show" className="space-y-2 text-sm text-mist-hi">
            {PROVIDERS.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <ModelChip provider={p.id} />
                <Badge tone={usable(p.id) ? "cyan" : "neutral"}>{usable(p.id) ? "Connected" : "Not connected"}</Badge>
                <span>{noteOf(p.id)}</span>
              </li>
            ))}
          </motion.ul>
        )}

        <StageNext from="generate" note={seeded ? "Three seeds are planted for you: the most novel platform idea from each model. Plant any others you want to grow." : undefined} />
      </div>
    </MotionConfig>
  );
}
