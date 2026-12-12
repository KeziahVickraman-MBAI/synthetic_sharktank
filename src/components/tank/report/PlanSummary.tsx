"use client";
// The Plan tab, laid out like the Play step: a strip of numbered pills (here, jump links), then one
// card per part: the chosen idea, the one task to do first, the milestones, the key risks and the
// diagrams (one board whose tabs switch between the four views). Showcase and the Business Model
// Canvas follow it in ReportScreen, using the same PlanBlock heading.
import Link from "next/link";
import { AlertTriangle, ArrowRight, Flag, Maximize2 } from "lucide-react";
import { stagePath } from "@/lib/tank/flow";
import { launchPlan, planMoney, PLAN_LANES } from "@/lib/tank/launchPlan";
import { readPanel } from "@/lib/tank/panel";
import { reworkedSince, versionAt, versionOf } from "@/lib/tank/rework";
import type { ReportModel } from "@/lib/tank/exports";
import { TOTAL_MAX, type TankSession } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import PlanBoard from "./PlanBoard";
import { BmcExportButtons } from "./BmcCanvas";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const laneLabel = (id: string) => PLAN_LANES.find((l) => l.id === id)?.label ?? id;

export const diagramsPath = (sessionId: string, view?: string) => `${stagePath(sessionId, "report")}/diagrams${view ? `?view=${encodeURIComponent(view)}` : ""}`;

/** The parts of the Plan tab, in order: the jump strip at the top links to these ids. */
export const PLAN_PARTS = [
  { id: "plan-idea", label: "Your idea" },
  { id: "plan-first", label: "Do this first" },
  { id: "plan-milestones", label: "Milestones" },
  { id: "plan-risks", label: "Key risks" },
  { id: "plan-diagrams", label: "Diagrams" },
  { id: "plan-showcase", label: "Worth showcasing" },
  { id: "plan-bmc", label: "Business Model Canvas" },
] as const;

/** One part of the Plan tab: a numbered heading, an optional note and action, then its cards. */
export function PlanBlock({ id, title, note, action, children }: { id: (typeof PLAN_PARTS)[number]["id"]; title: string; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  const n = PLAN_PARTS.findIndex((p) => p.id === id) + 1;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="dt-num mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-foam text-sm font-semibold text-navy">{n}</span>
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-xl font-semibold text-foam">
              {title}
            </h2>
            {note && <p className="mt-0.5 text-sm text-mist">{note}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The idea, its version and the relationship to the Sharks' assessment. */
function ChosenIdea({ session, m }: { session: TankSession; m: ReportModel }) {
  const i = m.idea;
  const panel = readPanel(session);
  const current = versionOf(i);
  const judged = versionAt(i, panel?.created_at);
  const reworked = reworkedSince(i, panel?.created_at);
  return (
    <Panel className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="dt-label">{m.crowned ? "Your winning idea" : "The panel's pick, not crowned yet"}</span>
        <Badge tone="outline">Version {current}</Badge>
      </div>
      <div className="flex items-start gap-4">
        <IdeaThumb idea={i} size={72} />
        <div className="min-w-0">
          <p className="text-2xl font-semibold text-foam">{i.name}</p>
          <p className="mt-1 text-mist-hi">{i.pitch}</p>
        </div>
      </div>
      <p className="text-[15px] text-mist-hi">
        {m.rank ? (
          <>
            The Sharks judged version <span className="dt-num">{judged}</span>:{" "}
            <span className="dt-num font-semibold text-foam">
              {m.rank.total.toFixed(1)} / {TOTAL_MAX}
            </span>
            , ranked <span className="dt-num font-semibold text-foam">{m.position}</span> of <span className="dt-num">{m.judged}</span> options ({m.rank.ins} in, {m.rank.outs} out).
          </>
        ) : (
          "The Sharks have not ranked this idea."
        )}
        {reworked && (
          <>
            {" "}
            <span className="font-medium text-foam">You reworked it after judging</span>, so version <span className="dt-num">{current}</span> has no Shark score yet.{" "}
            <Link href={stagePath(session.id, "sharks")} className="dt-link">
              Judge it again on the Sharks stage
            </Link>
            .
          </>
        )}
      </p>
    </Panel>
  );
}

export default function PlanSummary({ session, m }: { session: TankSession; m: ReportModel }) {
  const plan = launchPlan(session, m.idea);
  const first = [...plan.tasks].sort((a, b) => a.week - b.week || a.day - b.day)[0];
  const risks: { key: string; title: string; text: string }[] = [
    ...plan.sharkTests.slice(0, 3).map((t, k) => ({ key: `t${k}`, title: `${t.shark} (${t.stance === "in" ? "in" : "out"}) asked`, text: `${t.question} Tested in ${plan.phases[t.phase]?.label.split(":")[0].toLowerCase() ?? "the plan"}.` })),
    ...plan.splits.slice(0, 2).map((s, k) => ({ key: `s${k}`, title: "The Sharks disagree", text: `${s}.` })),
    ...(plan.bom.ceiling !== null && plan.bom.landed > plan.bom.ceiling
      ? [{ key: "cost", title: "Cost", text: `The rough landed cost of ${planMoney(plan, plan.bom.landed)} a unit is above the ${planMoney(plan, plan.bom.ceiling)} ceiling (a third of the price). Cut a part before raising the price.` }]
      : []),
    ...(!plan.print.ready ? [{ key: "print", title: "Print", text: "The 3D model has not passed the printability check yet. Run it on the Prototype stage before printing." }] : []),
  ];

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-4 print:hidden lg:flex-row lg:items-start lg:justify-between">
        <nav aria-label="Parts of the plan">
          <ol className="flex flex-wrap gap-2">
            {PLAN_PARTS.map((p, k) => (
              <li key={p.id}>
                <a href={`#${p.id}`} className="flex items-center gap-2 rounded-full border border-line py-1.5 pr-4 pl-1.5 text-sm font-medium text-mist-hi transition-colors duration-200 hover:border-foam hover:text-foam">
                  <span className="dt-num grid size-6 place-items-center rounded-full bg-ocean text-xs">{k + 1}</span>
                  {p.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="shrink-0">
          <p className="dt-label mb-2">Business Model Canvas</p>
          <BmcExportButtons session={session} size="sm" />
        </div>
      </div>

      <PlanBlock id="plan-idea" title="Your idea">
        <ChosenIdea session={session} m={m} />
      </PlanBlock>

      {first && (
        <PlanBlock id="plan-first" title="Do this first">
          <Panel className="flex items-start gap-4 border-l-4 border-l-cyan">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cyan-soft">
              <ArrowRight className="size-5 text-cyan" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="dt-label">
                Week {first.week}, {DAYS[first.day] ?? "Monday"} · {laneLabel(first.lane)}
              </p>
              <p className="mt-1 text-lg font-semibold text-foam">{first.title}</p>
              <p className="mt-1 text-[15px] text-mist-hi">{first.detail}</p>
            </div>
          </Panel>
        </PlanBlock>
      )}

      <PlanBlock id="plan-milestones" title="Milestones" note="Each phase ends with a pass/fail gate.">
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plan.phases.map((p, k) => (
            <li key={p.id}>
              <Panel pad="sm" className="flex h-full flex-col gap-3 p-5">
                <div className="flex items-center gap-2">
                  <span className="dt-num grid size-6 shrink-0 place-items-center rounded-full bg-ocean text-xs font-semibold text-foam">{k + 1}</span>
                  <p className="font-semibold text-foam">{p.label}</p>
                </div>
                <p className="flex-1 text-[15px] text-mist-hi">{p.goal}.</p>
                <p className="flex items-start gap-2 rounded-lg bg-ocean p-3 text-sm text-mist-hi">
                  <Flag className="mt-0.5 size-4 shrink-0 text-foam" aria-hidden />
                  <span>
                    <span className="font-medium text-foam">Pass if: </span>
                    {p.gate}
                  </span>
                </p>
              </Panel>
            </li>
          ))}
        </ol>
      </PlanBlock>

      <PlanBlock id="plan-risks" title="Key risks" note="The Sharks' open questions, and where the plan is tight.">
        {risks.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {risks.map((r) => (
              <li key={r.key}>
                <Panel pad="sm" className="flex h-full items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-coral-soft">
                    <AlertTriangle className="size-4 text-coral" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-foam">{r.title}</p>
                    <p className="mt-0.5 text-[15px] text-mist-hi">{r.text}</p>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        ) : (
          <Panel pad="sm" className="text-mist-hi">The Sharks raised no open questions on this idea.</Panel>
        )}
      </PlanBlock>

      <div className="print:hidden">
        <PlanBlock
          id="plan-diagrams"
          title="Diagrams"
          note="The same plan drawn four ways. Switch between them with the tabs; select a box to read more."
          action={
            <Link href={diagramsPath(session.id)} className="dt-link inline-flex min-h-11 shrink-0 items-center gap-2 text-[15px]">
              <Maximize2 className="size-4" aria-hidden />
              Open full-page view
            </Link>
          }
        >
          <PlanBoard session={session} compact />
        </PlanBlock>
      </div>
    </div>
  );
}
