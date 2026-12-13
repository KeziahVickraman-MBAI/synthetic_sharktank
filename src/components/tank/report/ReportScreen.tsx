"use client";
// Stage 6: the plan. One row of tabs: the Plan (the chosen idea and its version, the first task,
// the milestones, the key risks, the diagrams, the showcase and the Business Model Canvas), the Supporting evidence (the
// full report: concept, scores, novelty evidence, matched pair, journey) and the Downloads.
// Everything in the report comes from reportModel() in src/lib/tank/exports.ts, the same model the
// Markdown report is written from.
import { useState } from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { stagePath } from "@/lib/tank/flow";
import { versionOf } from "@/lib/tank/rework";
import { dimsText } from "@/lib/tank/ideas";
import { providerLabel, reportModel, splitLine, stepLine, type PairSide, type ReportModel } from "@/lib/tank/exports";
import type { NoveltyDetail } from "@/lib/tank/novelty";
import { LENSES, LENS_MAX, TOTAL_MAX, ideaById, type SetStats, type TankSession } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { SharkBadge } from "@/components/tank/SharkPortrait";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import SessionDownload from "./SessionDownload";
import PlanSummary from "./PlanSummary";
import ProjectPrint from "./ProjectPrint";
import { BmcExportButtons } from "./BmcCanvas";
import PracticalityMatrix from "../ideas/PracticalityMatrix";
import ProductReferences from "../ideas/ProductReferences";
import { PLAN_VIEWS } from "@/lib/tank/planViews";
import { useTank } from "@/components/tank/TankProvider";
import DivergenceMap from "@/components/tank/map/DivergenceMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { usePhoneApp } from "@/components/tank/LayoutPreference";
import { usePhoneNav } from "@/components/tank/PhoneNav";

const one = (v: number) => v.toFixed(1);
const f3 = (v: number | null | undefined) => (typeof v === "number" ? v.toFixed(3) : "not measured");
const SELECT = "min-h-11 w-full rounded-lg border border-line-strong bg-navy px-3 text-base text-foam";

function Num({ children }: { children: React.ReactNode }) {
  return <span className="dt-num font-semibold text-foam">{children}</span>;
}

function Section({ id, n, title, children }: { id: string; n?: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-5 border-t border-line pt-8 first:border-t-0 first:pt-0">
      <h2 id={id} className="text-2xl">
        {n !== undefined && <span className="dt-num mr-3 text-mist">{n}</span>}
        {title}
      </h2>
      {children}
    </section>
  );
}

/** No winner yet: show the panel's pick and let the user decide here. */
function Decide({ session, m }: { session: TankSession; m: ReportModel }) {
  const { act, busy } = useTank();
  const [other, setOther] = useState("");
  const [reason, setReason] = useState("");
  const pick = m.decision.panelPick;
  const others = session.panel!.ranking.filter((r) => r.idea_id !== pick?.id);
  return (
    <Panel className="space-y-6 print:hidden">
      <div>
        <p className="dt-label">Your decision</p>
        <p className="mt-2 text-mist-hi">
          The panel recommends <span className="font-semibold text-foam">{pick?.name ?? "an idea that is no longer in the session"}</span>
          {m.decision.panelTotal !== null && (
            <>
              {" "}
              at <Num>{one(m.decision.panelTotal)} / {TOTAL_MAX}</Num>
            </>
          )}
          . {m.decision.why}
        </p>
        <p className="mt-2 text-sm text-mist">
          The full verdicts are on the{" "}
          <Link href={stagePath(session.id, "sharks")} className="dt-link">
            Sharks stage
          </Link>
          .
        </p>
      </div>
      {pick && (
        <Button variant="primary" disabled={busy("crown")} onClick={() => act("crown", { ideaId: pick.id }).catch(() => {})}>
          Crown the panel&apos;s pick
        </Button>
      )}
      {others.length > 0 && (
        <div className="space-y-4 border-t border-line pt-6">
          <Field label="Or choose another judged option" htmlFor="crown-other">
            <select id="crown-other" className={SELECT} value={other} onChange={(e) => setOther(e.target.value)}>
              <option value="">Choose an option</option>
              {others.map((r) => (
                <option key={r.idea_id} value={r.idea_id}>
                  {ideaById(session, r.idea_id)?.name ?? r.idea_id} ({one(r.total)} / {TOTAL_MAX})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Why are you overruling the panel?" help="A sentence is enough. It is kept in the report." htmlFor="crown-reason">
            <Textarea id="crown-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={600} />
          </Field>
          <Button disabled={!other || reason.trim().length < 3 || busy("crown")} onClick={() => act("crown", { ideaId: other, reason: reason.trim() }).catch(() => {})}>
            Crown this one instead
          </Button>
        </div>
      )}
    </Panel>
  );
}

function Concept({ m, challenge }: { m: ReportModel; challenge: string | null }) {
  const i = m.idea;
  return (
    <Section id="report-concept" n={1} title={m.crowned ? "The winning concept" : "The panel's pick"}>
      <div className="flex items-start gap-5">
        <IdeaThumb idea={i} size={96} />
        <div className="min-w-0">
          <h3 className="text-3xl">{i.name}</h3>
          <p className="mt-2 text-lg text-mist-hi">{i.pitch}</p>
        </div>
      </div>
      {challenge && (
        <p className="text-mist">
          <span className="font-medium text-foam">The challenge. </span>
          {challenge}
        </p>
      )}
      <p>{i.description}</p>
      <dl className="workspace-fields grid gap-x-8 gap-y-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <dt className="text-mist">Version</dt>
        <dd className="dt-num">{versionOf(i)}</dd>
        <dt className="text-mist">Materials</dt>
        <dd>{i.materials.join(", ") || "Not given"}</dd>
        <dt className="text-mist">Rough size</dt>
        <dd className="dt-num">{dimsText(i)}</dd>
        <dt className="text-mist">Novelty index</dt>
        <dd>{m.point ? <Num>{Math.round(m.point.index)} / 100</Num> : "Not measured yet"}</dd>
        <dt className="text-mist">How it was chosen</dt>
        <dd>
          <span className="font-medium text-foam">{m.decision.headline}</span> {m.decision.why}
          {m.decision.state === "override" && m.decision.panelPick && (
            <span className="mt-1 block text-mist">
              The panel&apos;s own pick was {m.decision.panelPick.name}
              {m.decision.panelTotal !== null && ` (${one(m.decision.panelTotal)} / ${TOTAL_MAX})`}.
            </span>
          )}
        </dd>
      </dl>
      <div>
        <h3 className="text-lg">Its lineage</h3>
        <ol className="mt-3 space-y-4 border-l border-line-strong pl-5">
          {m.lineage.map((st) => (
            <li key={st.idea.id}>
              <p className="dt-label">
                {st.kicker} · {stepLine(st)}
              </p>
              <p className="mt-1 font-semibold text-foam">
                {st.idea.name}
                {st.point && <span className="dt-num ml-2 text-sm font-normal text-mist">novelty {Math.round(st.point.index)} / 100</span>}
              </p>
              {st.facts.map((f) => (
                <p key={f.label} className="mt-1 text-[15px] text-mist-hi">
                  <span className="text-mist">{f.label}: </span>
                  {f.text}
                </p>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

function Scores({ m }: { m: ReportModel }) {
  const rank = m.rank;
  return (
    <Section id="report-scores" n={2} title="The scores">
      {rank ? (
        <>
          <p>
            <span className="dt-num text-4xl font-semibold text-foam">{one(rank.total)}</span>
            <span className="dt-num ml-2 text-mist">/ {TOTAL_MAX}</span>
          </p>
          <p className="text-mist-hi">
            The three lens averages add up to <Num>{one(rank.subtotal)}</Num>, minus the Contrarian&apos;s penalty of <Num>{rank.penalty}</Num>. <Num>{rank.ins}</Num> in, <Num>{rank.outs}</Num> out. Ranked <Num>{m.position}</Num> of{" "}
            <Num>{m.judged}</Num> options judged.
            {m.control && (
              <>
                {" "}
                The baseline control, {m.control.idea.name}, scored <Num>{one(m.control.rank.total)} / {TOTAL_MAX}</Num>.
              </>
            )}
          </p>
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr className="border-b border-line-strong text-sm text-mist">
                <th scope="col" className="py-2 pr-3 font-medium">Lens</th>
                <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">Framework</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Average / {LENS_MAX}</th>
                {m.control && <th scope="col" className="py-2 text-right font-medium">Baseline control</th>}
              </tr>
            </thead>
            <tbody>
              {LENSES.map((l) => (
                <tr key={l.id} className="border-b border-line">
                  <th scope="row" className="py-2 pr-3 font-medium text-foam">{l.label}</th>
                  <td className="hidden py-2 pr-3 text-mist sm:table-cell">{l.framework}</td>
                  <td className="dt-num py-2 pr-3 text-right font-semibold">{one(rank.lens[l.id])}</td>
                  {m.control && <td className="dt-num py-2 text-right text-mist">{one(m.control.rank.lens[l.id])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {m.callouts.length > 0 && (
            <ul className="space-y-1 text-[15px] text-mist-hi">
              {m.callouts.map((c) => (
                <li key={c.id}>
                  {c.label}: {c.idea?.name ?? "Unknown idea"} ({c.reading}).
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-mist">This idea has no row in the panel&apos;s ranking.</p>
      )}

      <h3 className="text-lg">What each Shark said</h3>
      <ul className="space-y-6">
        {m.sharks.map((sh) => (
          <li key={sh.id} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SharkBadge id={sh.id} size={48} />
              <span className="flex items-center gap-2">
                {sh.ev.generic_penalty > 0 && <Badge tone="coral">Penalty {sh.ev.generic_penalty}</Badge>}
                <Badge tone={sh.ev.stance === "in" ? "outline" : "neutral"}>{sh.ev.stance === "in" ? "In" : "Out"}</Badge>
              </span>
            </div>
            <p>{sh.ev.verdict}</p>
            <details className="text-[15px]">
              <summary className="cursor-pointer text-mist-hi">{sh.name}&apos;s reasons, lens by lens</summary>
              <ul className="mt-2 space-y-1 text-mist-hi">
                {LENSES.map((l) => (
                  <li key={l.id}>
                    <span className="text-foam">{l.label}</span> <span className="dt-num">{sh.ev.scores[l.id]} / {LENS_MAX}</span>: {sh.ev.why[l.id]}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>

      {m.splits.length > 0 && (
        <>
          <h3 className="text-lg">Where the Sharks disagree</h3>
          <ul className="list-disc space-y-1 pl-5 text-mist-hi">
            {m.splits.map((sp) => (
              <li key={`${sp.lens}-${sp.low.shark_id}-${sp.high.shark_id}`}>{splitLine(sp)}</li>
            ))}
          </ul>
        </>
      )}

      <h3 className="text-lg">What to test next</h3>
      <ul className="list-disc space-y-1 pl-5 text-mist-hi">
        {m.sharks.map((sh) => (
          <li key={sh.id}>
            <span className="text-foam">{sh.name}:</span> {sh.ev.question}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function SetRow({ name, st }: { name: string; st: SetStats | null }) {
  return (
    <tr className="border-b border-line">
      <th scope="row" className="py-2 pr-3 font-medium text-foam">{name}</th>
      <td className="dt-num py-2 pr-3 text-right">{st?.n ?? 0}</td>
      <td className="dt-num py-2 pr-3 text-right font-semibold">{f3(st?.diversity)}</td>
      <td className="dt-num py-2 text-right">{f3(st?.mean_dist)}</td>
    </tr>
  );
}

function Evidence({ session, m }: { session: TankSession; m: ReportModel }) {
  const v = m.novelty;
  return (
    <Section id="report-novelty" n={3} title="The novelty evidence">
      {!v ? (
        <p className="text-mist">Novelty has not been measured for this session yet.</p>
      ) : (
        <>
          <p>
            <span className="dt-num text-4xl font-semibold text-foam">{v.uplift === null ? "–" : `${v.uplift.toFixed(2)}×`}</span>
            <span className="ml-2 text-mist">uplift: platform diversity ÷ baseline diversity</span>
          </p>
          <p className={v.uplift !== null && v.uplift < 1.2 ? "font-medium text-coral" : "text-mist-hi"}>{v.upliftNote}</p>
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr className="border-b border-line-strong text-sm text-mist">
                <th scope="col" className="py-2 pr-3 font-medium">Set</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Ideas</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Diversity</th>
                <th scope="col" className="py-2 text-right font-medium">Mean distance from the baseline centre</th>
              </tr>
            </thead>
            <tbody>
              <SetRow name="Baseline" st={v.baseline} />
              <SetRow name="Platform" st={v.platform} />
              <SetRow name="Grown in the tree" st={v.tree} />
            </tbody>
          </table>
          <p className="text-mist-hi">{v.winnerNote}</p>
          <p className="text-sm text-mist">
            Engine: <span className="dt-num">{v.engine}</span>. {v.engineNote} Diversity is the mean cosine distance between every pair of ideas in a set.
          </p>
          <Panel className="min-w-0 print:hidden">
            <DivergenceMap session={session} novelty={session.novelty as NoveltyDetail} selectedId={m.idea.id} onSelect={() => {}} />
          </Panel>
        </>
      )}
    </Section>
  );
}

function Side({ title, side }: { title: string; side: PairSide }) {
  return (
    <Panel tone="inset" className="space-y-3">
      <p className="dt-label">{title}</p>
      <div className="flex items-center gap-4">
        <IdeaThumb idea={side.idea} size={72} />
        <div className="min-w-0">
          <p className="font-semibold text-foam">{side.idea.name}</p>
          <p className="dt-num text-sm text-mist">{dimsText(side.idea)}</p>
          <p className="text-sm text-mist">
            Novelty index <span className="dt-num">{side.point ? `${Math.round(side.point.index)} / 100` : "not measured"}</span> · {providerLabel(side.idea.provider)}
          </p>
        </div>
      </div>
      <p className={side.print.state === "check" || side.print.state === "failed" ? "text-[15px] text-coral" : "text-[15px] text-mist-hi"}>{side.print.line}</p>
      {side.print.warnings.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-mist">
          {side.print.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {side.stl && (
        <Button asChild size="sm" className="print:hidden">
          <a href={side.stl.href} download={side.stl.filename}>
            <Download aria-hidden />
            Download STL
          </a>
        </Button>
      )}
    </Panel>
  );
}

function Pair({ session, m }: { session: TankSession; m: ReportModel }) {
  const { act, busy } = useTank();
  const base = m.pair.baseline;
  return (
    <Section id="report-pair" n={4} title="The matched pair">
      <p className="text-mist-hi">Print the platform design next to the obvious one. Holding both makes the difference hard to argue with.</p>
      <div className="workspace-stack grid gap-4 sm:grid-cols-2">
        <Side title="The platform design" side={m.pair.winner} />
        {base && !m.pair.same ? <Side title="The baseline design" side={base} /> : <Panel tone="inset" className="text-mist">{m.pair.same ? "The winning concept is itself a baseline idea, so there is no separate design to print beside it." : "No baseline design has been chosen yet."}</Panel>}
      </div>
      {m.crowned && m.pair.options.length > 0 && (
        <Field label="Baseline design to print beside it" htmlFor="pair-baseline" className="print:hidden">
          <select
            id="pair-baseline"
            className={SELECT}
            value={base?.idea.id ?? ""}
            disabled={busy("crown")}
            onChange={(e) => act("crown", { ideaId: m.idea.id, reason: session.winner?.reason ?? "", baselineId: e.target.value }).catch(() => {})}
          >
            {m.pair.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({providerLabel(o.provider)})
              </option>
            ))}
          </select>
        </Field>
      )}
      <p className="text-sm text-mist print:hidden">
        Build, adjust and export both models as one zip in the{" "}
        <Link href={stagePath(session.id, "studio")} className="dt-link">
          Prototype stage
        </Link>
        .
      </p>
    </Section>
  );
}

function Journey({ session, m }: { session: TankSession; m: ReportModel }) {
  const j = m.journey;
  const b = session.brief;
  return (
    <Section id="report-journey" n={5} title="How we got here">
      <dl className="workspace-fields grid gap-x-8 gap-y-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <dt className="text-mist">Run</dt>
        <dd>{j.mode === "demo" ? "Demo run: scripted sample output, no model was called." : "Live run: ideas came from the connected models."}</dd>
        {j.generated.map((g) => (
          <div key={g.set} className="contents">
            <dt className="text-mist">{g.set === "baseline" ? "Baseline ideas" : "Platform ideas"}</dt>
            <dd>
              <Num>{g.total}</Num> ({g.byProvider.map((x) => `${providerLabel(x.provider)} ${x.n}`).join(", ")})
            </dd>
          </div>
        ))}
        <dt className="text-mist">Branches grown</dt>
        <dd>
          <Num>{j.grown}</Num> ({j.byOp.iterate} iterated, {j.byOp.mutate} mutated, {j.byOp.merge} merged; {j.pruned} pruned)
        </dd>
        <dt className="text-mist">Who drove them</dt>
        <dd>
          Human edit {j.byDriver.human}, AI model {j.byDriver.model}, what-if card {j.byDriver.rulebreak}
        </dd>
        <dt className="text-mist">Provocation</dt>
        <dd>{b?.provocation ? `${b.provocation.title}: ${b.provocation.text}` : "None chosen"}</dd>
        <dt className="text-mist">Persona</dt>
        <dd>{b?.persona ? `${b.persona.name} (${b.persona.world}). ${b.persona.lens}` : "None chosen"}</dd>
        <dt className="text-mist">Analogy domains forced</dt>
        <dd>{j.domains.length ? j.domains.map((d) => `${providerLabel(d.provider)}: ${d.domains.join(", ")}`).join("; ") : "None recorded"}</dd>
        <dt className="text-mist">Prompt versions</dt>
        <dd className="dt-num text-sm">{j.prompts.length ? j.prompts.map((p) => `${p.id} v${p.version}`).join(", ") : "None recorded"}</dd>
      </dl>
    </Section>
  );
}

const DOWNLOADS = [
  { kind: "report", title: "The report (Markdown)", text: "This page as a file: the concept, the scores, the novelty numbers and the pair." },
  { kind: "bmc", title: "The Business Model Canvas (HTML)", text: "One printable page: customers, value, channels, revenue, costs, partners and the Sharks' riskiest guesses, filled in from this idea and its launch plan." },
  { kind: "skill", title: "The skill (SKILL.md)", text: "The procedure, the prompts, the frameworks and the Shark profiles, so another agent can repeat the process." },
  { kind: "session", title: "The session (JSON)", text: "Everything in this run: the brief, every idea, the novelty numbers and the panel." },
  { kind: "calls", title: "Every model call (JSON)", text: "Each prompt, model and output, oldest first, to compare the three models." },
] as const;

function Downloads({ session, crowned }: { session: TankSession; crowned: boolean }) {
  return (
    <Section id="report-downloads" title="Take it with you">
      <ul className="divide-y divide-line border-y border-line print:hidden">
        {DOWNLOADS.map((d) => (
          <li key={d.kind} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium text-foam">{d.title}</p>
              <p className="text-sm text-mist">{d.text}</p>
            </div>
            {/* One primary button per view: while a winner is still to be crowned, crowning is the main action. */}
            <Button asChild variant={crowned && d.kind === "report" ? "primary" : "secondary"}>
              <SessionDownload session={session} endpoint="export" params={{ kind: d.kind }} filename={`${session.id}-${d.kind}`}>
                <Download aria-hidden />
                Download
                <span className="sr-only">: {d.title}</span>
              </SessionDownload>
            </Button>
          </li>
        ))}
      </ul>
      <h3 className="text-lg print:hidden">The plan diagrams</h3>
      <ul className="divide-y divide-line border-y border-line print:hidden">
        {PLAN_VIEWS.map((p) => (
          <li key={p.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium text-foam">{p.label} (HTML)</p>
              <p className="text-sm text-mist">{p.hint.split(". ")[0]}. One file that works offline.</p>
            </div>
            <Button asChild variant="secondary">
              <SessionDownload session={session} endpoint="plan" params={{ view: p.id }} filename={`plan-${p.id}.html`}>
                <Download aria-hidden />
                Download
                <span className="sr-only">: {p.label}</span>
              </SessionDownload>
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-mist">
        Every prompt and output for this session is in the{" "}
        <Link href={`/tank/${session.id}/log`} className="dt-link">
          run log
        </Link>
        . The Sharks are simulated: their verdicts are a starting point for testing, not proof of a market.
      </p>
    </Section>
  );
}

const TAB = "data-[state=inactive]:hidden print:!block print:pt-10";

export default function ReportScreen() {
  const { session, act, busy } = useTank();
  const m = reportModel(session);
  // Phone app: the save and export buttons live in a bottom sheet, opened from the bottom bar.
  const phone = usePhoneApp();
  const [tab, setTab] = useState("plan");
  const [exportOpen, setExportOpen] = useState(false);
  usePhoneNav("screen", m?.crowned ? { next: { label: "Save & export", onClick: () => setExportOpen(true) }, hint: null } : null);
  return (
    <>
    {m && <ProjectPrint session={session} model={m} />}
    <div className="mx-auto max-w-[1200px] space-y-6 print:hidden">
      <StageHeader stage="report" title={m?.crowned ? "Save the plan" : "Choose your winner"} intro={m?.crowned ? "Your concept, launch plan and supporting evidence are ready to save." : "Choose the idea you want to develop before saving the final plan."}>
        {m?.crowned && (
          <div className="phone-app-hide flex flex-col items-stretch gap-3 print:hidden sm:items-end">
            <Button variant="primary" onClick={() => window.print()}>
              <Printer aria-hidden />
              Save project report as PDF
            </Button>
            <div className="flex flex-col gap-2 sm:items-end">
              <p className="dt-label">Business Model Canvas</p>
              <BmcExportButtons session={session} size="sm" />
            </div>
          </div>
        )}
      </StageHeader>
      {!m ? (
        <Panel>
          <p className="font-medium text-foam">There is no report yet.</p>
          <p className="mt-2 text-mist-hi">
            The Sharks have not judged a shortlist. Go to the{" "}
            <Link href={stagePath(session.id, "sharks")} className="dt-link">
              Sharks stage
            </Link>{" "}
            first.
          </p>
        </Panel>
      ) : (
        <>
          {!m.crowned && (
            <div className="max-w-[820px]">
              <Decide session={session} m={m} />
            </div>
          )}
          {/* The screen tabs stay mounted; the dedicated project report handles printing. */}
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="The plan and supporting evidence" className="print:hidden">
              <TabsTrigger value="plan">Plan</TabsTrigger>
              <TabsTrigger value="report">
                <span className="sm:hidden">Evidence</span>
                <span className="hidden sm:inline">Supporting evidence</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="plan" forceMount className={TAB}>
              <PlanSummary session={session} m={m} phoneActive={phone && tab === "plan"} />
            </TabsContent>
            <TabsContent value="report" forceMount className={`${TAB} max-w-[820px] space-y-8`}>
              <Concept m={m} challenge={session.brief?.challenge ?? null} />
              <Scores m={m} />
              <Evidence session={session} m={m} />
              <PracticalityMatrix session={session} />
              <section className="space-y-4"><h2 className="text-xl">Product references</h2>{session.ideas.filter(i => i.shortlisted).map(i => <div key={i.id}><h3 className="font-semibold">{i.name}</h3><ProductReferences idea={i} full /></div>)}</section>
              <Pair session={session} m={m} />
              <Journey session={session} m={m} />
            </TabsContent>
          </Tabs>
          <details className="border-t border-line pt-4"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Research and developer exports</summary><Downloads session={session} crowned={false} /></details>
          {m.crowned && (
            <p className="max-w-[820px] print:hidden">
              <Button variant="ghost" size="sm" disabled={busy("uncrown")} onClick={() => act("uncrown").catch(() => {})}>
                Change the winner
              </Button>
            </p>
          )}
        </>
      )}
      <StageNext from="report" />
      {phone && m?.crowned && (
        <Dialog open={exportOpen} onOpenChange={setExportOpen}>
          <DialogContent>
            <DialogTitle>Save &amp; export</DialogTitle>
            <DialogDescription>Your concept, launch plan and evidence, ready to keep.</DialogDescription>
            <div className="mt-5 space-y-5">
              <Button variant="primary" className="w-full" onClick={() => { setExportOpen(false); requestAnimationFrame(() => window.print()); }}>
                <Printer aria-hidden />
                Save project report as PDF
              </Button>
              <div className="space-y-2">
                <p className="dt-label">Business Model Canvas</p>
                <div className="phone-export-buttons"><BmcExportButtons session={session} /></div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div></>
  );
}
