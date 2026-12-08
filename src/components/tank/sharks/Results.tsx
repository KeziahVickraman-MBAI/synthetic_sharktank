"use client";
// The panel's results: the ranked table, where the Sharks disagree, and each idea's four verdicts.
import { CircleCheck, CircleX } from "lucide-react";
import { bodenInfo, druckerInfo } from "../../../../config/tank/frameworks";
import { tankShark, TANK_SHARKS } from "../../../../config/tank/sharks";
import { stanceSplits } from "@/lib/tank/panel";
import { ideaById, LENSES, LENS_MAX, TOTAL_MAX, type LensId, type PanelSplit, type PanelState, type SharkEvaluation, type TankSession } from "@/lib/tank/types";
import { Badge } from "@/components/ui/badge";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Score } from "@/components/ui/score";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { SharkBadge } from "@/components/tank/SharkPortrait";

interface Props {
  session: TankSession;
  panel: PanelState;
}

const nameOf = (s: TankSession, id: string) => ideaById(s, id)?.name ?? "Unknown idea";
const lensLabel = (id: LensId) => LENSES.find((l) => l.id === id)!.label;
const evalOf = (panel: PanelState, ideaId: string, sharkId: string) => panel.evaluations.find((e) => e.idea_id === ideaId && e.shark_id === sharkId);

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

export function RankingTable({ session, panel }: Props) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">The ranking</h2>
        <p className="mt-1 text-sm text-mist">
          Each lens is the average of the four Sharks, out of {LENS_MAX}. The total is the five averages added up, minus the Contrarian&apos;s penalty, out of {TOTAL_MAX}.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-navy">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-mist">
              <th scope="col" className="px-4 py-3 font-medium">#</th>
              <th scope="col" className="px-4 py-3 font-medium">Idea</th>
              {LENSES.map((l) => (
                <th key={l.id} scope="col" className="px-3 py-3 font-medium" title={`${l.framework}: ${l.question}`}>
                  {l.label}
                </th>
              ))}
              <th scope="col" className="px-3 py-3 font-medium">Subtotal</th>
              <th scope="col" className="px-3 py-3 font-medium">Penalty</th>
              <th scope="col" className="px-3 py-3 font-medium">Total / {TOTAL_MAX}</th>
              <th scope="col" className="px-3 py-3 font-medium">In / out</th>
            </tr>
          </thead>
          <tbody>
            {panel.ranking.map((r, k) => {
              const idea = ideaById(session, r.idea_id);
              return (
                <tr key={r.idea_id} className="border-b border-line align-middle last:border-b-0">
                  <td className="dt-num px-4 py-3 text-mist">{k + 1}</td>
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="flex items-center gap-3">
                      {idea && <IdeaThumb idea={idea} size={40} />}
                      <span className="min-w-0">
                        <span className="block font-semibold text-foam">{idea?.name ?? "Unknown idea"}</span>
                        <span className="flex flex-wrap items-center gap-2 text-xs text-mist">
                          <span>
                            Novelty <NoveltyBadge index={session.novelty?.points[r.idea_id]?.index} />
                          </span>
                          {r.idea_id === panel.control_id && <Badge tone="faded">Baseline control</Badge>}
                          {r.idea_id === panel.recommendation.idea_id && <Badge tone="cyan">Panel&apos;s pick</Badge>}
                        </span>
                      </span>
                    </span>
                  </th>
                  {LENSES.map((l) => (
                    <td key={l.id} className="px-3 py-3">
                      <Score value={r.lens[l.id]} max={LENS_MAX} size="sm" bar />
                    </td>
                  ))}
                  <td className="dt-num px-3 py-3 text-foam">{r.subtotal.toFixed(1)}</td>
                  <td className={`dt-num px-3 py-3 ${r.penalty ? "font-semibold text-coral" : "text-mist"}`}>{r.penalty ? `−${r.penalty}` : "0"}</td>
                  <td className="dt-num px-3 py-3 text-lg font-semibold text-foam">{r.total.toFixed(1)}</td>
                  <td className="dt-num px-3 py-3 text-mist">
                    {r.ins} in, {r.outs} out
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------- 2. where the Sharks disagree ----------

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
  const stance = stanceSplits(panel.ranking);
  const sharkNames = (ideaId: string, s: "in" | "out") =>
    panel.evaluations
      .filter((e) => e.idea_id === ideaId && e.stance === s)
      .map((e) => tankShark(e.shark_id).name)
      .join(", ");
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">Where the Sharks disagree</h2>
        <p className="mt-1 text-sm text-mist">Every lens where two Sharks are 3 or more points apart on the same idea, biggest gap first. A split is a question to test, not a mistake.</p>
      </div>
      {panel.splits.length === 0 ? (
        <p className="rounded-xl border border-line bg-navy p-4 text-mist">No two Sharks are 3 or more points apart on any lens.</p>
      ) : (
        <ol className="space-y-4">
          {panel.splits.map((x) => (
            <li key={`${x.idea_id}:${x.lens}`} className="rounded-xl border border-line bg-navy p-4">
              <p className="font-semibold text-foam">
                {lensLabel(x.lens)} of {nameOf(session, x.idea_id)}: {tankShark(x.low.shark_id).name} {x.low.score}, {tankShark(x.high.shark_id).name} {x.high.score}
                <span className="dt-num ml-2 text-sm font-normal text-mist">{x.gap} points apart</span>
              </p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <SplitSide panel={panel} split={x} side="low" />
                <SplitSide panel={panel} split={x} side="high" />
              </div>
            </li>
          ))}
        </ol>
      )}
      {stance.length > 0 && (
        <div className="rounded-xl border border-line bg-navy p-4">
          <h3 className="text-lg">Split on in or out</h3>
          <ul className="mt-2 space-y-1 text-sm text-foam">
            {stance.map((r) => (
              <li key={r.idea_id}>
                <span className="font-semibold">{nameOf(session, r.idea_id)}:</span> {r.ins} in ({sharkNames(r.idea_id, "in")}), {r.outs} out ({sharkNames(r.idea_id, "out")})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ---------- 3. each idea's four verdicts ----------

function VerdictCard({ e, splits }: { e: SharkEvaluation; splits: PanelSplit[] }) {
  const shark = tankShark(e.shark_id);
  const drucker = druckerInfo(e.drucker_source);
  const boden = bodenInfo(e.boden_level);
  return (
    <article className={`flex flex-col gap-4 rounded-xl border bg-navy p-4 ${shark.contrarian ? "border-coral" : "border-line"}`}>
      <div className="flex items-start justify-between gap-3">
        <SharkBadge id={e.shark_id} size={56} />
        <Stance stance={e.stance} />
      </div>
      <p className="text-foam">{e.verdict}</p>

      {shark.contrarian && (
        <div className="rounded-xl border border-coral bg-coral-soft p-3">
          <p className="text-sm font-semibold text-coral">
            Generic penalty: <span className="dt-num">{e.generic_penalty ? `−${e.generic_penalty}` : "0"}</span> of 10
          </p>
          <p className="mt-1 text-sm text-foam">
            <span className="text-mist">What it resembles: </span>
            {e.why.novelty}
          </p>
        </div>
      )}

      <dl className="space-y-3">
        {LENSES.map((l) => {
          const split = splits.find((x) => x.lens === l.id && (x.low.shark_id === e.shark_id || x.high.shark_id === e.shark_id));
          return (
            <div key={l.id} className="border-t border-line pt-3">
              <dt className="flex items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-foam">
                  {l.label}
                  {split && <Badge tone="outline">{split.low.shark_id === e.shark_id ? "Lowest" : "Highest"} of a {split.gap}-point split</Badge>}
                </span>
                <Score value={e.scores[l.id]} max={LENS_MAX} size="sm" />
              </dt>
              <dd className="mt-1 text-sm text-mist">
                {e.why[l.id]}
                {l.id === "market_need" && (
                  <span className="mt-1 block">
                    <span className="font-medium text-foam">Drucker: {drucker.label}.</span> {drucker.gloss}
                  </span>
                )}
                {l.id === "novelty" && (
                  <span className="mt-1 block">
                    <span className="font-medium text-foam">Boden: {boden.label}.</span> {boden.gloss}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className="mt-auto rounded-xl bg-ocean p-3 text-sm text-foam">
        <span className="block text-xs text-mist">Tough question</span>
        {e.question}
      </p>
    </article>
  );
}

export function VerdictTabs({ session, panel }: Props) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">The verdicts, idea by idea</h2>
        <p className="mt-1 text-sm text-mist">Four Sharks side by side: each one&apos;s stance, verdict, five scores with a reason, the Drucker source and Boden level they named, and one tough question.</p>
      </div>
      <Tabs defaultValue={panel.recommendation.idea_id}>
        <TabsList aria-label="Ideas judged">
          {panel.ranking.map((r, k) => (
            <TabsTrigger key={r.idea_id} value={r.idea_id}>
              <span className="dt-num text-mist">{k + 1}</span> {nameOf(session, r.idea_id)}
              {r.idea_id === panel.control_id && <span className="text-xs text-mist">(baseline control)</span>}
            </TabsTrigger>
          ))}
        </TabsList>
        {panel.ranking.map((r) => {
          const idea = ideaById(session, r.idea_id);
          const splits = panel.splits.filter((x) => x.idea_id === r.idea_id);
          return (
            <TabsContent key={r.idea_id} value={r.idea_id} className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                {idea && <IdeaThumb idea={idea} size={56} />}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-foam">
                    {idea?.name}
                    {r.idea_id === panel.control_id && <Badge tone="faded">Baseline control</Badge>}
                  </p>
                  <p className="text-sm text-mist">{idea?.pitch}</p>
                </div>
                <div className="text-right">
                  <Score value={r.total} max={TOTAL_MAX} />
                  <p className="text-xs text-mist">
                    {r.subtotal.toFixed(1)} {r.penalty ? `minus ${r.penalty}` : "with no penalty"}
                  </p>
                </div>
              </div>
              <p className="text-sm text-mist">
                {splits.length
                  ? `The Sharks split here on ${splits.map((x) => `${lensLabel(x.lens).toLowerCase()} (${tankShark(x.low.shark_id).name} ${x.low.score}, ${tankShark(x.high.shark_id).name} ${x.high.score})`).join("; ")}.`
                  : "No lens has two Sharks 3 or more points apart on this idea."}
              </p>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {TANK_SHARKS.map((sh) => {
                  const e = evalOf(panel, r.idea_id, sh.id);
                  return e ? <VerdictCard key={sh.id} e={e} splits={splits} /> : null;
                })}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
