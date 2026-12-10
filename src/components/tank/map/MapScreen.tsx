"use client";
// Stage 4, Divergence: novelty is measured, not claimed.
// The headline numbers, the map, where the models disagree, and every idea ranked rarest first.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RefreshCw, Sprout, Star, X } from "lucide-react";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { stagePath } from "@/lib/tank/flow";
import { LEXICAL_ENGINE, type NoveltyDetail } from "@/lib/tank/novelty";
import { baselineIdeas, ideaById, providerInfo, shortlist, type Idea, type SetStats } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Badge, ModelChip, ModelMark } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NoveltyBadge, noveltyTone } from "@/components/ui/novelty";
import { Panel, PanelLabel, PanelTitle } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import DivergenceMap from "./DivergenceMap";
import { fmtDist, fmtTimes, ideaKind, isPlaceholderEngine, KIND_LABEL } from "./mapModel";

const LOW_UPLIFT = 1.2; // below this the platform did not diverge much

function Num({ children }: { children: React.ReactNode }) {
  return <span className="dt-num font-semibold text-foam">{children}</span>;
}

function ShortlistButton({ idea, size = "sm" }: { idea: Idea; size?: "sm" | "md" }) {
  const { session, act, busy } = useTank();
  const full = !idea.shortlisted && shortlist(session).length >= MAX_SHORTLIST;
  const key = `shortlist:${idea.id}`;
  return (
    <Button
      size={size}
      variant={idea.shortlisted ? "outline" : "secondary"}
      aria-pressed={idea.shortlisted}
      disabled={full || busy(key)}
      title={full ? `The shortlist holds ${MAX_SHORTLIST} ideas. Remove one first.` : undefined}
      onClick={() => act("shortlist", { ideaId: idea.id, on: !idea.shortlisted }, { key }).catch(() => {})}
    >
      <Star aria-hidden />
      {idea.shortlisted ? "Shortlisted" : "Shortlist"}
      <span className="sr-only"> {idea.name}</span>
    </Button>
  );
}

export default function MapScreen() {
  const { session, status, act, call, busy } = useTank();
  const novelty = session.novelty as NoveltyDetail | null;
  const measuring = busy("novelty");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const measure = () => {
    setFailed(null);
    call("novelty", {}, { quiet: true }).catch((e: Error) => setFailed(e.message || "The measurement failed."));
  };

  // Placeholder numbers (the sample session) are not measurements, and a word-based measure
  // should be replaced as soon as the embedding model is available: measure once, by ourselves.
  const asked = useRef(false);
  const engine = novelty?.engine ?? null;
  const semanticReady = !!status?.backend?.embed_engine;
  useEffect(() => {
    if (asked.current || engine === null) return;
    if (isPlaceholderEngine(engine) || (engine === LEXICAL_ENGINE && semanticReady)) {
      asked.current = true;
      call("novelty", {}, { quiet: true }).catch(() => {});
    }
  }, [engine, semanticReady, call]);

  const hasBaseline = baselineIdeas(session).length > 0;
  const header = (
    <StageHeader stage="map" intro="How far did the platform get from the average answer? Every idea is turned into numbers that stand for its meaning, then measured against the baseline ideas.">
      {hasBaseline && (
        <Button onClick={measure} disabled={measuring}>
          {measuring ? <Ping /> : <RefreshCw aria-hidden />}
          {measuring ? "Measuring" : "Measure again"}
        </Button>
      )}
    </StageHeader>
  );

  if (!session.ideas.length || !hasBaseline) {
    return (
      <div className="space-y-10">
        {header}
        <Panel>
          <PanelTitle>{session.ideas.length ? "The baseline set is missing" : "Nothing to measure yet"}</PanelTitle>
          <p className="mt-2 max-w-[640px] text-mist">
            Novelty is measured as distance from the baseline ideas: what the models say when asked plainly. They are the yardstick, so without them there is nothing to measure against. Run the baseline set in Generate first.
          </p>
          <Button asChild variant="primary" className="mt-6">
            <Link href={stagePath(session.id, "generate")}>Go to Generate</Link>
          </Button>
        </Panel>
        <StageNext from="map" />
      </div>
    );
  }

  if (!novelty || isPlaceholderEngine(novelty.engine)) {
    return (
      <div className="space-y-10">
        {header}
        <Panel>
          {measuring ? (
            <Sonar label={`Measuring the distance between ${session.ideas.length} ideas`} detail="Each idea is embedded, then compared with the baseline ideas." />
          ) : (
            <>
              <PanelTitle>Not measured yet</PanelTitle>
              <p className="mt-2 text-mist">{failed ?? "The ideas have not been measured against the baseline yet."}</p>
              <Button variant="primary" className="mt-6" onClick={measure}>
                Measure now
              </Button>
            </>
          )}
        </Panel>
        <StageNext from="map" />
      </div>
    );
  }

  const { sets, uplift, baseline_radius: radius } = novelty;
  const lexical = novelty.engine === LEXICAL_ENGINE;
  const stale = novelty.n !== session.ideas.length;
  const ranked = session.ideas.filter((i) => novelty.points[i.id]).sort((a, b) => novelty.points[a.id].rank - novelty.points[b.id].rank);
  const selected = ideaById(session, selectedId) ?? ranked[0] ?? null;
  const times = (d: number | null | undefined) => (radius > 0 && d !== null && d !== undefined ? d / radius : null);
  const name = (id: string | null | undefined) => ideaById(session, id)?.name ?? "an idea";

  const rows: { label: string; stats: SetStats | null }[] = [
    { label: "Baseline", stats: sets.baseline },
    { label: "Platform", stats: sets.platform },
    { label: "Grown in the tree", stats: sets.tree },
  ];
  const upliftLine =
    uplift === null
      ? "There are not yet enough ideas in both sets to compare how varied they are."
      : uplift >= LOW_UPLIFT
        ? `The platform set is ${uplift.toFixed(1)}× as varied as the baseline set.`
        : uplift >= 1
          ? `The platform set is only ${uplift.toFixed(2)}× as varied as the baseline set. The platform did not diverge much this time.`
          : `The platform set is less varied than the baseline set (${uplift.toFixed(2)}×). The platform did not diverge this time.`;

  const loners = ranked.filter((i) => novelty.points[i.id].nearest_other_model !== null).sort((a, b) => novelty.points[b.id].nearest_other_model! - novelty.points[a.id].nearest_other_model!).slice(0, 3);
  const pairs = (novelty.closest_pairs ?? []).filter((p) => ideaById(session, p.a) && ideaById(session, p.b)).slice(0, 4);
  const trio = novelty.closest_trio && novelty.closest_trio.ids.every((id) => ideaById(session, id)) ? novelty.closest_trio : null;

  return (
    <div className="space-y-12">
      {header}

      {/* Which embedding produced the numbers, said plainly. */}
      <Panel tone="inset" pad="sm" className={lexical ? "border-coral/50" : undefined}>
        <p className="text-sm text-mist">
          <span className="font-medium text-foam">{lexical ? "Word-based fallback. " : "Measured by meaning. "}</span>
          {lexical ? (
            <>
              The embedding service is off, so these distances count shared words, not meaning. Start it with <code className="dt-num text-foam">npm run dev:all</code>, then measure again to get distances based on meaning.
            </>
          ) : (
            <>
              Engine: <span className="dt-num text-foam">{novelty.engine}</span>, a sentence-embedding model running on this machine.
            </>
          )}{" "}
          <span className="dt-num text-foam">{novelty.n}</span> ideas measured at <span className="dt-num text-foam">{new Date(novelty.computed_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>.
          {stale && " New ideas have arrived since: measure again to include them."}
          {failed && <span className="text-coral"> {failed}</span>}
        </p>
      </Panel>

      <div className={measuring ? "space-y-12 opacity-60" : "space-y-12"} aria-busy={measuring}>
        {/* ---------- headline numbers ---------- */}
        <section aria-labelledby="map-numbers" className="space-y-4">
          <h2 id="map-numbers" className="text-2xl">
            The headline numbers
          </h2>
          <Panel>
            <PanelLabel>Platform against baseline</PanelLabel>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="dt-num text-5xl font-semibold text-foam">{uplift === null ? "–" : `${uplift.toFixed(2)}×`}</span>
              <span className={uplift !== null && uplift < LOW_UPLIFT ? "text-lg text-coral" : "text-lg text-foam"}>{upliftLine}</span>
            </p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-mist">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-4 font-medium">Set</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Ideas</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Diversity (0 to 1)</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Mean distance from the baseline centre</th>
                    <th scope="col" className="py-2 font-medium">Mean novelty index (0 to 100)</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ label, stats }) =>
                    stats ? (
                      <tr key={label} className="border-b border-line last:border-0">
                        <th scope="row" className="py-2 pr-4 font-medium text-foam">{label}</th>
                        <td className="py-2 pr-4"><Num>{stats.n}</Num></td>
                        <td className="py-2 pr-4"><Num>{stats.n > 1 ? fmtDist(stats.diversity) : "–"}</Num></td>
                        <td className="py-2 pr-4">
                          <Num>{fmtDist(stats.mean_dist)}</Num> <span className="text-mist">({fmtTimes(times(stats.mean_dist))} typical)</span>
                        </td>
                        <td className="py-2"><Num>{stats.mean_index}</Num></td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
            </div>
            <ul className="mt-5 space-y-1.5 text-sm text-mist">
              <li>
                <span className="text-foam">Diversity</span> is the average distance between two ideas in the same set: 0 means the same idea twice, 1 means nothing in common.
                {sets.baseline && sets.platform && sets.baseline.n > 1 && sets.platform.n > 1 && (
                  <>
                    {" "}Two baseline ideas are <Num>{fmtDist(sets.baseline.diversity)}</Num> apart on average; two platform ideas are <Num>{fmtDist(sets.platform.diversity)}</Num> apart.
                  </>
                )}
              </li>
              <li>
                <span className="text-foam">Distance from the baseline centre</span> is how far an idea sits from the average of the baseline ideas. A typical baseline idea sits <Num>{fmtDist(radius)}</Num> away: that is the yardstick.
                {sets.platform && radius > 0 && (
                  <>
                    {" "}The platform ideas sit <Num>{fmtTimes(times(sets.platform.mean_dist))}</Num> as far out on average.
                  </>
                )}
                {sets.tree && radius > 0 && (
                  <>
                    {" "}The ideas grown in the tree sit <Num>{fmtTimes(times(sets.tree.mean_dist))}</Num> as far out.
                  </>
                )}
              </li>
              <li>
                <span className="text-foam">Novelty index</span>: a typical baseline idea scores <Num>20</Num>, an idea twice as far out scores <Num>60</Num>, three times as far scores <Num>100</Num>.
              </li>
            </ul>
          </Panel>
        </section>

        {/* ---------- the map ---------- */}
        <section aria-labelledby="map-chart" className="space-y-4">
          <h2 id="map-chart" className="text-2xl">
            The map
          </h2>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel className="min-w-0">
              <DivergenceMap session={session} novelty={novelty} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
            </Panel>
            <Panel className="min-w-0 self-start" aria-live="polite">
              {selected && novelty.points[selected.id] ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <PanelLabel>{selectedId ? "Selected idea" : "Rarest idea"}</PanelLabel>
                    {selectedId && (
                      <Button size="sm" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Clear the selection">
                        <X aria-hidden />
                      </Button>
                    )}
                  </div>
                  <div className="mt-3 flex items-start gap-4">
                    <IdeaThumb idea={selected} size={72} />
                    <div className="min-w-0">
                      <PanelTitle className="break-words">{selected.name}</PanelTitle>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <ModelChip provider={selected.provider} model={selected.model} demo={selected.demo} openModel={selected.open_model} />
                        <Badge>{KIND_LABEL[ideaKind(selected)]}</Badge>
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 text-foam">{selected.pitch}</p>
                  <dl className="mt-4 space-y-1.5 text-sm text-mist">
                    <div className="flex justify-between gap-4">
                      <dt>Novelty index (0 to 100)</dt>
                      <dd><NoveltyBadge index={novelty.points[selected.id].index} showWords /></dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Distance from the baseline centre</dt>
                      <dd>
                        <Num>{fmtDist(novelty.points[selected.id].dist)}</Num> ({fmtTimes(times(novelty.points[selected.id].dist))} typical)
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Rarity rank</dt>
                      <dd>
                        <Num>#{novelty.points[selected.id].rank}</Num> of {novelty.n}
                      </dd>
                    </div>
                    {novelty.points[selected.id].nearest_other_model !== null && (
                      <div className="flex justify-between gap-4">
                        <dt>Closest idea from another model</dt>
                        <dd className="text-right">
                          {novelty.nearest_other?.[selected.id] ? `${name(novelty.nearest_other[selected.id])}, ` : ""}
                          <Num>{fmtDist(novelty.points[selected.id].nearest_other_model)}</Num> away
                        </dd>
                      </div>
                    )}
                    {selected.parents.length > 0 && (
                      <div className="flex justify-between gap-4">
                        <dt>Grown from</dt>
                        <dd className="text-right text-foam">{selected.parents.map((p) => name(p)).join(" and ")}</dd>
                      </div>
                    )}
                  </dl>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <ShortlistButton idea={selected} size="md" />
                    {selected.planted ? (
                      <Button asChild variant="ghost">
                        <Link href={stagePath(session.id, "tree")}>
                          <Sprout aria-hidden />
                          In the tree
                        </Link>
                      </Button>
                    ) : (
                      <Button disabled={busy(`plant:${selected.id}`)} onClick={() => act("plant", { ideaId: selected.id }, { key: `plant:${selected.id}` }).catch(() => {})}>
                        <Sprout aria-hidden />
                        Plant in the tree
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-mist">Select an idea on the map to see its details.</p>
              )}
            </Panel>
          </div>
        </section>

        {/* ---------- where the models disagree ---------- */}
        <section aria-labelledby="map-models" className="space-y-4">
          <h2 id="map-models" className="text-2xl">
            Where the models disagree
          </h2>
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel>
              <PanelTitle>Between the models</PanelTitle>
              <p className="mt-2 text-sm text-mist">How far apart two models&apos; average ideas are. A small baseline distance means that, asked plainly, they said the same thing.</p>
              <ul className="mt-4 space-y-3 text-sm">
                {novelty.disagreement.map((d) => (
                  <li key={`${d.a}-${d.b}`}>
                    <span className="flex items-center gap-1.5 font-medium text-foam">
                      <ModelMark provider={d.a} size={16} /> {providerInfo(d.a).label} and <ModelMark provider={d.b} size={16} /> {providerInfo(d.b).label}
                    </span>
                    <span className="text-mist">
                      Baseline <Num>{fmtDist(d.baseline)}</Num> apart, platform <Num>{fmtDist(d.platform)}</Num> apart
                      {d.baseline !== null && d.platform !== null && d.baseline > 0 ? (
                        <>
                          {" "}(<Num>{fmtTimes(d.platform / d.baseline)}</Num>)
                        </>
                      ) : null}
                      .
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-mist">With a few ideas per model this describes this run, not the models in general.</p>
            </Panel>
            <Panel>
              <PanelTitle>All the models said this</PanelTitle>
              <p className="mt-2 text-sm text-mist">The closest ideas written by different models.</p>
              {trio && (
                <p className="mt-4 text-sm text-foam">
                  One idea from each model, all within <Num>{fmtDist(trio.spread)}</Num> of each other: {trio.ids.map((id) => name(id)).join(", ")}.
                </p>
              )}
              {pairs.length ? (
                <ul className="mt-4 space-y-3 text-sm">
                  {pairs.map((p) => {
                    const a = ideaById(session, p.a)!;
                    const b = ideaById(session, p.b)!;
                    return (
                      <li key={`${p.a}-${p.b}`}>
                        <span className="flex flex-wrap items-center gap-1.5 text-foam">
                          <ModelMark provider={a.provider} size={16} /> {a.name} <span className="text-mist">and</span> <ModelMark provider={b.provider} size={16} /> {b.name}
                        </span>
                        <span className="text-mist">
                          <Num>{fmtDist(p.dist)}</Num> apart · {KIND_LABEL[ideaKind(a)]}
                          {ideaKind(a) !== ideaKind(b) ? ` and ${KIND_LABEL[ideaKind(b)].toLowerCase()}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-mist">{novelty.closest_pairs ? "Only one model has written ideas so far." : "Measure again to name the closest ideas."}</p>
              )}
            </Panel>
            <Panel>
              <PanelTitle>Only one model went here</PanelTitle>
              <p className="mt-2 text-sm text-mist">Ideas with no close neighbour from another model.</p>
              {loners.length ? (
                <ul className="mt-4 space-y-3 text-sm">
                  {loners.map((i) => (
                    <li key={i.id}>
                      <span className="flex items-center gap-1.5 font-medium text-foam">
                        <ModelMark provider={i.provider} size={16} /> {i.name}
                      </span>
                      <span className="text-mist">
                        No other model came within <Num>{fmtDist(novelty.points[i.id].nearest_other_model)}</Num> of it.
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-mist">Only one model has written ideas so far.</p>
              )}
            </Panel>
          </div>
        </section>

        {/* ---------- rarest first (also the table of everything on the map) ---------- */}
        <section aria-labelledby="map-rarest" className="space-y-4">
          <h2 id="map-rarest" className="text-2xl">
            Rarest first
          </h2>
          <p className="max-w-[720px] text-mist">Every idea, ranked by rarity: the average distance to its three nearest neighbours. The rarest is at the top and the most common at the bottom.</p>
          <Panel pad="none" className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Every idea on the map, rarest first</caption>
              <thead className="text-mist">
                <tr className="border-b border-line">
                  <th scope="col" className="px-4 py-3 font-medium">Rank</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Idea</th>
                  <th scope="col" className="hidden py-3 pr-4 font-medium md:table-cell">Set</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Novelty index</th>
                  <th scope="col" className="hidden py-3 pr-4 font-medium md:table-cell">Distance from centre</th>
                  <th scope="col" className="hidden py-3 pr-4 font-medium lg:table-cell">Rarity</th>
                  <th scope="col" className="py-3 pr-4 font-medium"><span className="sr-only">Shortlist</span></th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((idea) => {
                  const p = novelty.points[idea.id];
                  const dim = noveltyTone(p.index) === "faded" ? "opacity-60" : "";
                  return (
                    <tr key={idea.id} className="border-b border-line last:border-0">
                      <td className={`px-4 py-3 align-middle ${dim}`}><Num>#{p.rank}</Num></td>
                      <td className={`py-3 pr-4 ${dim}`}>
                        <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => { setSelectedId(idea.id); document.getElementById("map-chart")?.scrollIntoView({ block: "start" }); }}>
                          <IdeaThumb idea={idea} size={44} />
                          <span className="min-w-0">
                            <span className="block font-medium text-foam">{idea.name}</span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-mist">
                              <ModelMark provider={idea.provider} size={14} /> {providerInfo(idea.provider).label}
                              <span className="md:hidden"> · {KIND_LABEL[ideaKind(idea)]}</span>
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className={`hidden py-3 pr-4 text-mist md:table-cell ${dim}`}>{KIND_LABEL[ideaKind(idea)]}</td>
                      <td className="py-3 pr-4"><NoveltyBadge index={p.index} /></td>
                      <td className={`hidden py-3 pr-4 text-mist md:table-cell ${dim}`}>
                        <Num>{fmtDist(p.dist)}</Num> ({fmtTimes(times(p.dist))})
                      </td>
                      <td className={`hidden py-3 pr-4 lg:table-cell ${dim}`}><Num>{fmtDist(p.rarity)}</Num></td>
                      <td className="py-3 pr-4 text-right"><ShortlistButton idea={idea} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </section>
      </div>

      <StageNext from="map" />
    </div>
  );
}
