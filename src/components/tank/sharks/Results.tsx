"use client";
// The evidence under the decision, kept short: one ranked list (each idea with the version judged
// and an "Improve" action), the three call-outs, the biggest disagreements (three, with "Show
// all") and each idea's four verdicts (one idea at a time, picked from a list).
import { useState } from "react";
import { CircleCheck, CircleX, Repeat2 } from "lucide-react";
import { tankShark, TANK_SHARKS } from "../../../../config/tank/sharks";
import { lensLabel, panelCallouts, SPLITS_SHOWN } from "@/lib/tank/panel";
import { ideaById, LENSES, LENS_MAX, TOTAL_MAX, type PanelSplit, type PanelState, type SharkEvaluation, type TankSession } from "@/lib/tank/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Score } from "@/components/ui/score";
import { Label } from "@/components/ui/input";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { SharkBadge } from "@/components/tank/SharkPortrait";
import SharkCaseBook from "./SharkCaseBook";
import { VersionNote } from "./Decision";

interface Props {
  session: TankSession;
  panel: PanelState;
}

const nameOf = (s: TankSession, id: string) => ideaById(s, id)?.name ?? "Unknown idea";
const evalOf = (panel: PanelState, ideaId: string, sharkId: string) => panel.evaluations.find((e) => e.idea_id === ideaId && e.shark_id === sharkId);
const ControlBadge = () => <Badge tone="faded">Control: the most typical obvious idea</Badge>;

function Stance({ stance }: { stance: "in" | "out" }) {
  return stance === "in" ? (
    <Badge tone="cyan">
      <CircleCheck className="size-3.5" aria-hidden /> In
    </Badge>
  ) : (
    <Badge tone="neutral">
      <CircleX className="size-3.5" aria-hidden /> Out
    </Badge>
  );
}

// ---------- 1. the ranking ----------

export function RankedList({ session, panel, onImprove }: Props & { onImprove: (ideaId: string) => void }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">The ranking</h2>
        <p className="mt-1 text-sm text-mist">
          The four Sharks&apos; average on desirability, viability and feasibility, added up, minus anything Snarks took off for being generic. Out of {TOTAL_MAX}.
        </p>
      </div>
      <ol className="divide-y divide-line rounded-xl border border-line bg-navy">
        {panel.ranking.map((r, k) => {
          const idea = ideaById(session, r.idea_id);
          const control = r.idea_id === panel.control_id;
          return (
            <li key={r.idea_id} className="flex flex-wrap items-center gap-4 p-4">
              <span className="dt-num w-6 text-lg text-mist">{k + 1}</span>
              {idea && <IdeaThumb idea={idea} size={48} />}
              <div className="min-w-0 flex-1 basis-48">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-foam">
                  {idea?.name ?? "Unknown idea"}
                  {control && <ControlBadge />}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mist">
                  {!control && <VersionNote session={session} panel={panel} ideaId={r.idea_id} />}
                  <span>
                    {r.ins} in, {r.outs} out
                  </span>
                  {r.penalty > 0 && <span className="text-coral">{r.penalty} off for being generic</span>}
                  <span>
                    Novelty <NoveltyBadge index={session.novelty?.points[r.idea_id]?.index} />
                  </span>
                </p>
              </div>
              <Score value={r.total} max={TOTAL_MAX} bar className="w-24" />
              {!control && idea && (
                <Button variant="secondary" onClick={() => onImprove(r.idea_id)} aria-label={`Improve ${idea.name}`}>
                  <Repeat2 aria-hidden /> Improve
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---------- 2. the three call-outs ----------

export function Callouts({ session }: { session: TankSession }) {
  const callouts = panelCallouts(session);
  if (!callouts.length) return null;
  return (
    <section className="space-y-4" aria-label="Call-outs">
      <ul className="workspace-stack grid gap-4 md:grid-cols-3">
        {callouts.map((c) => (
          <li key={c.id} className="rounded-xl border border-line bg-navy p-4">
            <p className="dt-label">{c.label}</p>
            <p className="mt-1 text-lg font-semibold text-foam">{c.idea?.name ?? "Unknown idea"}</p>
            <p className="dt-num mt-1 text-sm text-foam">{c.reading}</p>
            <p className="mt-2 text-sm text-mist">{c.how}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-mist">Worked out from the scores and the measured novelty, not written by a model. The control is left out.</p>
    </section>
  );
}

// ---------- 3. where the Sharks disagree ----------

function SplitSide({ panel, split, side }: { panel: PanelState; split: PanelSplit; side: "low" | "high" }) {
  const who = split[side];
  const shark = tankShark(who.shark_id);
  return (
    <div className={`rounded-xl border bg-ocean p-4 ${shark.contrarian ? "border-coral" : "border-line"}`}>
      <div className="flex items-center justify-between gap-3">
        <SharkBadge id={who.shark_id} size={40} />
        <Score value={who.score} max={LENS_MAX} />
      </div>
      <p className="mt-3 text-sm text-foam">{evalOf(panel, split.idea_id, who.shark_id)?.why[split.lens]}</p>
    </div>
  );
}

export function Disagreements({ session, panel }: Props) {
  const [all, setAll] = useState(false);
  const shown = all ? panel.splits : panel.splits.slice(0, SPLITS_SHOWN);
  const hidden = panel.splits.length - SPLITS_SHOWN;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">Where the Sharks disagree</h2>
        <p className="mt-1 text-sm text-mist">The biggest gaps between two Sharks on the same lens of the same idea. A gap is a question to test, not a mistake.</p>
      </div>
      {panel.splits.length === 0 ? (
        <p className="rounded-xl border border-line bg-navy p-4 text-mist">No two Sharks are 3 or more points apart on any lens.</p>
      ) : (
        <ol className="space-y-4">
          {shown.map((x) => (
            <li key={`${x.idea_id}:${x.lens}`} className="rounded-xl border border-line bg-navy p-4">
              <p className="font-semibold text-foam">
                {lensLabel(x.lens)} of {nameOf(session, x.idea_id)}
                <span className="dt-num ml-2 text-sm font-normal text-mist">{x.gap} points apart</span>
              </p>
              <div className="workspace-stack mt-3 grid gap-3 md:grid-cols-2">
                <SplitSide panel={panel} split={x} side="low" />
                <SplitSide panel={panel} split={x} side="high" />
              </div>
            </li>
          ))}
        </ol>
      )}
      {hidden > 0 && (
        <Button variant="secondary" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? `Show the ${SPLITS_SHOWN} biggest` : `Show all ${panel.splits.length}`}
        </Button>
      )}
    </section>
  );
}

// ---------- 4. each idea's four verdicts ----------

function VerdictCard({ e, splits }: { e: SharkEvaluation; splits: PanelSplit[] }) {
  const shark = tankShark(e.shark_id);
  return (
    <article className={`flex flex-col gap-4 rounded-xl border bg-navy p-4 ${shark.contrarian ? "border-coral" : "border-line"}`}>
      <div className="flex items-start justify-between gap-3">
        <SharkBadge id={e.shark_id} size={56} />
        <Stance stance={e.stance} />
      </div>
      <p className="text-foam">{e.verdict}</p>

      {shark.contrarian && (
        <p className="rounded-xl border border-coral bg-coral-soft p-3 text-sm font-semibold text-coral">
          Taken off for being generic: <span className="dt-num">{e.generic_penalty}</span> of 10
        </p>
      )}

      <dl className="space-y-3">
        {LENSES.map((l) => {
          const split = splits.find((x) => x.lens === l.id && (x.low.shark_id === e.shark_id || x.high.shark_id === e.shark_id));
          return (
            <div key={l.id} className="border-t border-line pt-3">
              <dt className="flex items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-foam">
                  {l.label}
                  {split && <Badge tone="outline">{split.low.shark_id === e.shark_id ? "Lowest" : "Highest"} of a {split.gap}-point gap</Badge>}
                </span>
                <Score value={e.scores[l.id]} max={LENS_MAX} size="sm" />
              </dt>
              <dd className="mt-1 text-sm text-mist">{e.why[l.id]}</dd>
            </div>
          );
        })}
      </dl>

      <p className="mt-auto rounded-xl bg-ocean p-3 text-sm text-foam">
        <span className="block text-xs text-mist-hi">Tough question</span>
        {e.question}
      </p>
      {e.suggestion && (
        // What would raise this Shark's lowest score: the rework ("Improve") can apply it.
        <p className="rounded-xl border border-cyan/40 bg-cyan-soft p-3 text-sm text-foam">
          <span className="block text-xs text-mist-hi">To raise {lensLabel(LENSES.map((l) => l.id).sort((a, b) => e.scores[a] - e.scores[b])[0]).toLowerCase()}, change this</span>
          {e.suggestion}
        </p>
      )}
      <SharkCaseBook sharkId={e.shark_id} verdict={e.verdict} />
    </article>
  );
}

/** One idea's four verdicts at a time; the idea is picked from a list rather than a second row of tabs. */
export function VerdictTabs({ session, panel }: Props) {
  const [ideaId, setIdeaId] = useState(panel.recommendation.idea_id);
  const r = panel.ranking.find((x) => x.idea_id === ideaId) ?? panel.ranking[0];
  const idea = ideaById(session, r.idea_id);
  const splits = panel.splits.filter((x) => x.idea_id === r.idea_id);
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">The verdicts, idea by idea</h2>
        <p className="mt-1 text-sm text-mist">Each Shark&apos;s decision, its three scores with a reason for each, and one tough question. Written in the cartoon Sharks&apos; voices: none of it is a statement by a real person.</p>
      </div>
      <div className="max-w-md space-y-2">
        <Label htmlFor="verdict-idea">Idea</Label>
        <select
          id="verdict-idea"
          value={r.idea_id}
          onChange={(e) => setIdeaId(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-line-strong bg-navy px-3 text-base text-foam"
        >
          {panel.ranking.map((x, k) => (
            <option key={x.idea_id} value={x.idea_id}>
              {k + 1}. {nameOf(session, x.idea_id)}
              {x.idea_id === panel.control_id ? " (control)" : ""} · {x.total.toFixed(1)} / {TOTAL_MAX}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {idea && <IdeaThumb idea={idea} size={56} />}
        <div className="min-w-0 flex-1 basis-48">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-foam">
            {idea?.name}
            {r.idea_id === panel.control_id && <ControlBadge />}
          </p>
          <p className="text-sm text-mist">{idea?.pitch}</p>
        </div>
        <div className="text-right">
          <Score value={r.total} max={TOTAL_MAX} />
          <p className="text-sm text-mist">
            {r.ins} in, {r.outs} out
          </p>
        </div>
      </div>
      <div className="workspace-stack grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TANK_SHARKS.map((sh) => {
          const e = evalOf(panel, r.idea_id, sh.id);
          return e ? <VerdictCard key={sh.id} e={e} splits={splits} /> : null;
        })}
      </div>
    </section>
  );
}
