"use client";
// The Plan tab's default view: the chosen idea (its version and how that version relates to the
// Sharks' scores), the one task to do first, the four milestones and the key risks. The diagrams
// live on their own full-width page (/tank/[id]/report/diagrams); here they are a short list of links.
import Link from "next/link";
import { AlertTriangle, ArrowRight, Flag, Maximize2 } from "lucide-react";
import { stagePath } from "@/lib/tank/flow";
import { launchPlan, planMoney, PLAN_LANES } from "@/lib/tank/launchPlan";
import { readPanel } from "@/lib/tank/panel";
import { PLAN_VIEWS } from "@/lib/tank/planViews";
import { reworkedSince, versionAt, versionOf } from "@/lib/tank/rework";
import type { ReportModel } from "@/lib/tank/exports";
import { TOTAL_MAX, type TankSession } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const laneLabel = (id: string) => PLAN_LANES.find((l) => l.id === id)?.label ?? id;

export const diagramsPath = (sessionId: string, view?: string) => `${stagePath(sessionId, "report")}/diagrams${view ? `?view=${encodeURIComponent(view)}` : ""}`;

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 border-t border-line pt-6">
      <h2 id={id} className="text-xl">
        {title}
      </h2>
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
    <div className="max-w-[820px] space-y-6">
      <ChosenIdea session={session} m={m} />

      {first && (
        <Block id="plan-first" title="Do this first">
          <div className="flex items-start gap-3">
            <ArrowRight className="mt-1 size-5 shrink-0 text-cyan" aria-hidden />
            <div className="min-w-0">
              <p className="dt-label">
                Week {first.week}, {DAYS[first.day] ?? "Monday"} · {laneLabel(first.lane)}
              </p>
              <p className="mt-1 font-semibold text-foam">{first.title}</p>
              <p className="mt-1 text-[15px] text-mist-hi">{first.detail}</p>
            </div>
          </div>
        </Block>
      )}

      <Block id="plan-milestones" title="Milestones">
        <ol className="space-y-4 border-l border-line-strong pl-5">
          {plan.phases.map((p) => (
            <li key={p.id}>
              <p className="font-semibold text-foam">{p.label}</p>
              <p className="text-[15px] text-mist-hi">{p.goal}.</p>
              <p className="mt-1 flex items-start gap-2 text-[15px] text-mist-hi">
                <Flag className="mt-1 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="font-medium text-foam">Pass if: </span>
                  {p.gate}
                </span>
              </p>
            </li>
          ))}
        </ol>
      </Block>

      <Block id="plan-risks" title="Key risks">
        {risks.length ? (
          <ul className="space-y-3">
            {risks.map((r) => (
              <li key={r.key} className="flex items-start gap-3">
                <AlertTriangle className="mt-1 size-4 shrink-0 text-coral" aria-hidden />
                <p className="min-w-0 text-[15px] text-mist-hi">
                  <span className="font-medium text-foam">{r.title}: </span>
                  {r.text}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mist-hi">The Sharks raised no open questions on this idea.</p>
        )}
      </Block>

      <Block id="plan-diagrams" title="Diagrams">
        <p className="text-[15px] text-mist-hi">The same plan drawn four ways. Each opens on its own page at full width, where you can select a box to read more.</p>
        <ul className="divide-y divide-line border-y border-line print:hidden">
          {PLAN_VIEWS.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <p className="font-medium text-foam">{p.label}</p>
                <p className="text-sm text-mist">{p.hint.split(". ")[0]}.</p>
              </div>
              <Link href={diagramsPath(session.id, p.id)} className="dt-link inline-flex min-h-11 shrink-0 items-center gap-2 text-[15px]">
                <Maximize2 className="size-4" aria-hidden />
                Open full-page view
                <span className="sr-only">: {p.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}
