"use client";
// Stage 5, Prototype: pick an idea, see its 3D model, tweak the key dimensions with sliders,
// read the printability report, download STL and OpenSCAD, and export the matched pair.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, TriangleAlert } from "lucide-react";
import { api } from "@/lib/client";
import { MAX_SHORTLIST, typicalBaseline } from "@/lib/tank/actions";
import { demoProgram } from "@/lib/tank/demo/shapes";
import { reworkStage } from "@/lib/tank/prototypeSummary";
import { versionOf } from "@/lib/tank/rework";
import { clampValues } from "@/lib/tank/shape";
import { baselineIdeas, ideaById, platformIdeas, shortlist, treeIdeas, type CadBuild, type Idea, type TankSession, type TankStatus } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import IdeaThumb from "../IdeaThumb";
import { StageHeader, StageNext } from "../StageHeader";
import { useTank } from "../TankProvider";
import { VersionTrail } from "../rework/Rework";
import { decodeBase64 } from "../three/meshes";
import Viewer, { type ViewerLook } from "../three/Viewer";
import DesignScores from "./DesignScores";
import { sizeText } from "./files";
import MatchedPair from "./MatchedPair";
import PartsList from "./PartsList";
import { ReadinessSummary, ReworkStatus } from "./Readiness";
import { PartCard, useParts, ViewToolbar } from "./ViewControls";
import Workbench, { type WorkbenchTab } from "./Workbench";

/**
 * Is the Python engine up? Asks as soon as the page opens (the provider's check may be minutes old),
 * again whenever the tab comes back into view, and every few seconds, so a stale "not running"
 * clears by itself once the engine answers.
 */
function useEngine(status: TankStatus | null): [boolean | null, (on: boolean) => void, string | null] {
  const [polled, setPolled] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null); // why it is down, when the server knows (a paused online engine)
  useEffect(() => {
    let off = false;
    const check = () =>
      api<TankStatus>("/api/tank/status")
        .then((s) => {
          if (off) return;
          setPolled(!!s.backend);
          setNote(s.backend ? null : (s.backend_note ?? null));
        })
        .catch(() => {});
    const onShow = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    const t = setInterval(check, 8000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      off = true;
      clearInterval(t);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return [polled ?? (status ? !!status.backend : null), setPolled, note ?? (status && !status.backend ? (status.backend_note ?? null) : null)];
}

const indexOf = (s: TankSession, idea: Idea) => s.novelty?.points[idea.id]?.index ?? -1;
const mostNovel = (s: TankSession, list: Idea[]) => [...list].sort((a, b) => indexOf(s, b) - indexOf(s, a))[0] ?? null;

/** A scripted sample model written before the current scripted programs (for example the old generic dish): build it again, once. */
const staleSample = (s: TankSession, idea: Idea) => {
  const m = idea.model3d;
  if (!m || m.source !== "demo" || s.mode !== "demo") return false;
  // A scripted refine only changes the sliders, so comparing the parts keeps a refined model.
  return JSON.stringify(m.program.parts) !== JSON.stringify(demoProgram(idea).parts);
};

/** The pair to print unless the user picks otherwise. */
function pairDefaults(s: TankSession): { platform: Idea | null; baseline: Idea | null } {
  const isPlatform = (i: Idea | null | undefined): i is Idea => !!i && i.set === "platform";
  const winner = ideaById(s, s.winner?.idea_id);
  const panelTop = s.panel?.ranking.map((r) => ideaById(s, r.idea_id)).find(isPlatform);
  const platform = (isPlatform(winner) ? winner : null) ?? panelTop ?? mostNovel(s, shortlist(s).filter(isPlatform)) ?? mostNovel(s, treeIdeas(s).filter((i) => isPlatform(i) && !i.pruned)) ?? mostNovel(s, platformIdeas(s));
  const chosen = ideaById(s, s.winner?.baseline_id);
  return { platform, baseline: chosen?.set === "baseline" ? chosen : typicalBaseline(s) };
}

function ModelState({ idea, working }: { idea: Idea; working: boolean }) {
  const m = idea.model3d;
  if (m?.report)
    return m.report.printable ? (
      <span className="inline-flex items-center gap-1 text-xs text-mist">
        <Check className="size-3.5" aria-hidden /> Printable
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-xs text-coral">
        <TriangleAlert className="size-3.5" aria-hidden /> Needs work
      </span>
    );
  if (working)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-mist">
        <Ping /> Forming
      </span>
    );
  return <span className={cn("text-xs", m?.error ? "text-coral" : "text-mist")}>{m?.error ? "Not built" : "No model yet"}</span>;
}

/** The model's state in a few words, for the compact picker. */
function stateWords(idea: Idea, working: boolean): string {
  const m = idea.model3d;
  if (m?.report) return m.report.printable ? "printable" : "needs work";
  if (working) return "forming";
  return m?.error ? "not built" : "no model yet";
}

/** On narrow screens: one native select instead of the tall list, so the viewer starts near the top. */
function ModelPicker({ groups, selectedId, onSelect }: { groups: { title: string; ideas: Idea[] }[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const { busy } = useTank();
  const shown = groups.filter((g) => g.ideas.length);
  if (!shown.length) return null;
  return (
    <div className="lg:hidden">
      <Label htmlFor="prototype-model" className="text-sm">
        Model to inspect
      </Label>
      <select id="prototype-model" className="mt-2 min-h-11 w-full rounded-xl border border-line bg-navy px-3 text-base text-foam hover:border-line-strong" value={selectedId ?? ""} onChange={(e) => onSelect(e.target.value)}>
        {shown.map((g) => (
          <optgroup key={g.title} label={g.title}>
            {g.ideas.map((i) => (
              <option key={i.id} value={i.id}>
                {`${i.name} · v${versionOf(i)} · ${stateWords(i, busy(`cad:${i.id}`))}`}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function IdeaGroup({ title, count, hint, ideas, selectedId, onSelect }: { title: string; count?: string; hint?: string; ideas: Idea[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const { session, busy } = useTank();
  if (!ideas.length && !hint) return null;
  return (
    <section>
      <PanelLabel>{title}</PanelLabel>
      {count && <p className="mt-0.5 text-xs text-mist">{count}</p>}
      {ideas.length === 0 && <p className="mt-2 text-sm text-mist">{hint}</p>}
      <ul className="mt-2 flex flex-col gap-1.5">
        {ideas.map((idea) => {
          const on = idea.id === selectedId;
          return (
            <li key={idea.id}>
              <button type="button" aria-pressed={on} onClick={() => onSelect(idea.id)} className={cn("flex min-h-11 w-full items-center gap-2.5 rounded-lg border p-1.5 text-left transition-colors duration-200", on ? "border-cyan bg-cyan-soft" : "border-line bg-navy hover:border-line-strong")}>
                <IdeaThumb idea={idea} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-1.5">
                    <span className="truncate text-sm font-medium text-foam">{idea.name}</span>
                    {!!idea.earlier?.length && <span className="dt-num shrink-0 text-xs text-cyan" title="Reworked: this is a later version">v{idea.earlier.length + 1}</span>}
                  </span>
                  <span className="flex items-center gap-2.5">
                    <NoveltyBadge index={session.novelty?.points[idea.id]?.index} />
                    <ModelState idea={idea} working={busy(`cad:${idea.id}`)} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function StudioScreen() {
  const { session, status, act, call, busy } = useTank();
  const [engine, setEngine, engineNote] = useEngine(status);
  const [pick, setPick] = useState<{ platform?: string; baseline?: string }>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ key: string; build: CadBuild; values?: Record<string, number> } | null>(null);
  const [lit, setLit] = useState<{ key: string; index: number } | null>(null);
  const [look, setLook] = useState<ViewerLook>("product");
  const [breakdown, setBreakdown] = useState(false);
  const [spread, setSpread] = useState(0.7);
  const [regroup, setRegroup] = useState(0);
  const [picked, setPicked] = useState<{ key: string; index: number } | null>(null);
  const [scoresFor, setScoresFor] = useState<string | null>(null); // the idea whose design scores have been shown
  const [replay, setReplay] = useState(0); // each click on the model plays the scores' animation again
  const [tab, setTab] = useState<WorkbenchTab>("scores");
  const [dimsOpen, setDimsOpen] = useState(false);
  const [dimsHost, setDimsHost] = useState<HTMLDivElement | null>(null);
  const [dirty, setDirty] = useState(false); // the sliders hold unsaved changes
  const [justReworked, setJustReworked] = useState<string | null>(null);
  // Arriving from another stage with ?idea=<id> selects that idea; a later pick here wins.
  const wanted = useSearchParams().get("idea");

  const defaults = pairDefaults(session);
  const platform = ideaById(session, pick.platform) ?? defaults.platform;
  const baseline = ideaById(session, pick.baseline) ?? defaults.baseline;
  const short = shortlist(session);
  const others = treeIdeas(session).filter((i) => !i.shortlisted && !i.pruned);
  const beside = baseline && !short.includes(baseline) && !others.includes(baseline) ? [baseline] : [];
  const listed = [...short, ...others, ...beside];
  const selected = listed.find((i) => i.id === (chosen ?? wanted)) ?? listed[0] ?? null;
  const model = selected?.model3d ?? null;
  const working = !!selected && busy(`cad:${selected.id}`);
  const scoring = !!selected && busy(`cad:review:${selected.id}`);
  const lastRework = selected?.earlier?.at(-1)?.reworked_from;
  const showRework = !!selected && !!lastRework && (justReworked === selected.id || ((lastRework === "prototype" || lastRework === "sharks") && reworkStage(selected, { building: working, scoring }) !== "ready"));

  const offered = new Set<string>();
  const platformOptions = [platform, ...short, ...others, ...platformIdeas(session)].filter((i): i is Idea => !!i && i.set === "platform" && !offered.has(i.id) && !!offered.add(i.id));

  // Models the screen needs: write the two of the matched pair if they are missing, and build
  // any listed model that was written while the engine was off, once the engine is back.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    const t = tried.current;
    if (engine === false) for (const k of [...t]) if (k.endsWith(":build")) t.delete(k);
    const ask = (idea: Idea, why: string) => {
      const key = `${idea.id}:${why}`;
      if (t.has(key) || busy(`cad:${idea.id}`)) return;
      t.add(key);
      call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}`, quiet: true }).catch(() => {});
    };
    for (const idea of [platform, baseline]) if (idea && !idea.model3d) ask(idea, "write");
    if (engine) for (const idea of listed) if (idea.model3d && !idea.model3d.report) ask(idea, "build");
    if (engine)
      for (const idea of [...listed, platform, baseline])
        if (idea && staleSample(session, idea)) {
          const key = `${idea.id}:upgrade`;
          if (t.has(key) || busy(`cad:${idea.id}`)) continue;
          t.add(key);
          call("cad", { action: "generate", ideaId: idea.id, force: true }, { key: `cad:${idea.id}`, quiet: true }).catch(() => {});
        }
  });

  const modelKey = selected && model ? `${selected.id}:${model.updated_at}` : "";
  const live = preview && preview.key === modelKey ? preview.build : null;
  const liveBytes = useMemo(() => (live ? decodeBase64(live.stl_b64) : null), [live]);
  const shown = live?.report ?? model?.report ?? null;
  const description = selected ? `${selected.name}. ${shown ? `${sizeText(shown)}. ${shown.printable ? "Printable as it is." : `Needs work: ${shown.warnings[0] ?? "it fails a printability check."}`}` : "No 3D model yet."}` : "No idea selected.";
  const full = short.length >= MAX_SHORTLIST;
  const values = model ? clampValues(model.program, model.values) : {};
  // The model taken apart, for the values on screen (a slider preview's, or the saved ones).
  const shownValues = live && preview?.values ? preview.values : model?.report || model?.hash ? values : null;
  const { parts, loading: partsLoading, problem: partsProblem } = useParts(model?.program ?? null, shownValues);
  const pickedPart = picked && picked.key === modelKey ? picked.index : null;
  const activePart = lit && lit.key === modelKey ? lit.index : pickedPart;
  const highlight = model && activePart !== null ? { program: model.program, values: shownValues ?? values, index: activePart } : null;
  const showing = breakdown ? "product" : look;
  const showScores = (id: string) => {
    setScoresFor(id);
    setTab("scores");
    setReplay((n) => n + 1);
  };
  const build = (idea: Idea) => call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}` }).catch(() => {});

  return (
    // The page's two tabs sit on the title row, so the model starts high on the first screen.
    <Tabs defaultValue="model" className="space-y-6">
      <StageHeader stage="studio">
        <TabsList aria-label="Prototype views">
          <TabsTrigger value="model">The model</TabsTrigger>
          <TabsTrigger value="pair">Print the matched pair</TabsTrigger>
        </TabsList>
      </StageHeader>

      {engine === false && (
        <Panel tone="solid" role="status" className="flex items-start gap-3 border-coral/50">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />
          <div>
            <p className="font-medium text-foam">The 3D engine is not answering.</p>
            {engineNote ? (
              <p className="mt-1 text-sm text-mist">{engineNote} This page checks again every few seconds.</p>
            ) : (
              <p className="mt-1 text-sm text-mist">
                On your own computer, start it with <code className="dt-num text-foam">npm run dev:all</code>. On the online copy, the engine wakes up by itself within about a minute; this page checks again every few seconds. Models that were built earlier still show; the sliders are switched off until the engine is back.
              </p>
            )}
          </div>
        </Panel>
      )}

        <TabsContent value="model" className="pt-0">
      <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        {/* ---------- left: what can be prototyped (a select on narrow screens) ---------- */}
        <nav aria-label="Ideas to prototype" className="min-w-0 space-y-3 lg:row-span-2 lg:space-y-5">
          <Link href={`/tank/${session.id}/generate`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-mist transition-colors hover:text-foam">
            <ArrowLeft className="size-4" aria-hidden />
            Back to the ideas
          </Link>
          <ModelPicker
            groups={[
              { title: `Kept (${short.length} of ${MAX_SHORTLIST})`, ideas: short },
              { title: "Other ideas", ideas: others },
              { title: "The obvious answer", ideas: beside },
            ]}
            selectedId={selected?.id ?? null}
            onSelect={setChosen}
          />
          {short.length === 0 && <p className="text-sm text-mist lg:hidden">Nothing is kept yet. Keep an idea on the Ideas screen.</p>}
          <div className="hidden space-y-5 lg:block">
            <IdeaGroup title="Your kept designs" count={`${short.length} of ${MAX_SHORTLIST} kept`} hint="Nothing is kept yet. Keep an idea on the Ideas screen." ideas={short} selectedId={selected?.id ?? null} onSelect={setChosen} />
            <IdeaGroup title="Other ideas" ideas={others} selectedId={selected?.id ?? null} onSelect={setChosen} />
            <IdeaGroup title="The obvious answer to print next to it" ideas={beside} selectedId={selected?.id ?? null} onSelect={setChosen} />
          </div>
        </nav>

        {/* ---------- centre: the viewer ---------- */}
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl text-foam">
                    {selected.name} <span className="dt-num text-mist">· v{versionOf(selected)}</span>
                  </h2>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mist">
                    <span>{selected.set === "baseline" ? "What any AI suggests" : "Your idea"}</span>
                    {shown && <span className="dt-num">{sizeText(shown)}</span>}
                  </p>
                </div>
                <Button size="sm" onClick={() => act("shortlist", { ideaId: selected.id, on: !selected.shortlisted }).catch(() => {})} disabled={busy("shortlist") || (!selected.shortlisted && full)} title={!selected.shortlisted && full ? `You can keep ${MAX_SHORTLIST} ideas. Take one out first.` : undefined}>
                  {selected.shortlisted ? "Kept" : "Keep"}
                </Button>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-mist" title={selected.pitch}>
                {selected.pitch}
              </p>
              <ReadinessSummary idea={selected} session={session} report={shown} building={working} scoring={scoring} dirty={dirty && !!model} />
              {showRework && <ReworkStatus idea={selected} session={session} building={working} scoring={scoring} onScore={() => showScores(selected.id)} onDismiss={justReworked === selected.id ? () => setJustReworked(null) : undefined} />}
              {model?.hash || liveBytes ? (
                <>
                  <Viewer
                    className="mt-3 h-[420px] sm:h-[500px] lg:h-[calc(100vh-445px)] lg:max-h-[680px] lg:min-h-[380px]"
                    fitKey={selected.id}
                    highlight={highlight}
                    look={showing}
                    parts={parts}
                    breakdown={breakdown}
                    spread={spread}
                    regroup={regroup}
                    onPick={(index) => setPicked(index === null ? null : { key: modelKey, index })}
                    onModelClick={model?.report ? () => showScores(selected.id) : undefined}
                    models={[{ id: selected.id, hash: model?.hash, stl: liveBytes, tone: selected.set === "baseline" ? "baseline" : "platform" }]}
                    description={description}
                  >
                  <ViewToolbar
                    look={showing}
                    onLook={(l) => {
                      setLook(l);
                      if (l === "print") setBreakdown(false);
                    }}
                    breakdown={breakdown}
                    onBreakdown={(on) => {
                      setBreakdown(on);
                      if (!on) setRegroup((n) => n + 1);
                    }}
                    spread={spread}
                    onSpread={setSpread}
                    onRegroup={() => setRegroup((n) => n + 1)}
                    ready={!!parts && parts.pieces.length > 1}
                    loading={partsLoading}
                    problem={partsProblem ?? (parts && parts.pieces.length <= 1 ? "This model is one solid with no separate parts, so there is nothing to take apart." : null)}
                  />
                    {model && pickedPart !== null && <PartCard program={model.program} values={shownValues ?? values} part={pickedPart} onClose={() => setPicked(null)} />}
                    {/* the dimensions popup and its button are drawn here by the Workbench */}
                    <div ref={setDimsHost} />
                  </Viewer>
                  <p className="mt-2 text-xs text-mist">
                    Click the model for its usability, practicality and aesthetics scores; adjust its size with the button in the corner. Drag to turn, scroll to zoom, right-drag to pan (arrow keys and + / - with the view in focus).{" "}
                    {showing === "print" ? "The grid is a 220 mm print bed; the file prints as this one piece." : "Shown as the finished product; the file you download prints as one piece."}
                  </p>
                </>
              ) : (
                <Panel tone="inset" className="mt-4 grid min-h-[320px] place-items-center text-center">
                  {working ? (
                    <Sonar label={selected.earlier?.length ? `Building version ${selected.earlier.length + 1} of the 3D model` : "Writing the shape program and building the solid"} detail={session.mode === "live" ? "A model writes the shape; this can take a minute." : undefined} />
                  ) : (
                    <div className="max-w-sm">
                      <p className="font-medium text-foam">{model ? "This model has not been built yet." : "No 3D model yet."}</p>
                      <p className="mt-2 text-sm text-mist">{model?.error ?? "A model writes a small shape program for this idea, and the 3D engine builds and checks it."}</p>
                      <Button variant="primary" className="mt-4" onClick={() => build(selected)} disabled={!!model && engine === false}>
                        {model ? "Build it now" : "Build the 3D model"}
                      </Button>
                    </div>
                  )}
                </Panel>
              )}
              <VersionTrail session={session} idea={selected} focus="prototype" className="mt-4" />
            </>
          ) : (
            <Panel tone="inset">
              <p className="font-medium text-foam">No ideas to prototype yet.</p>
              <p className="mt-1 text-sm text-mist">Keep an idea on the Ideas screen first.</p>
            </Panel>
          )}
        </div>

        {selected && model && (
          <Workbench
            key={modelKey}
            idea={selected}
            model={model}
            session={session}
            engine={engine}
            preview={live}
            onPreview={(b, v) => setPreview(b ? { key: modelKey, build: b, values: v } : null)}
            onEngine={setEngine}
            tab={tab}
            onTab={setTab}
            dimsHost={dimsHost}
            dimsOpen={dimsOpen}
            onDimsOpen={setDimsOpen}
            onDirty={setDirty}
            scores={<DesignScores idea={selected} previewing={!!live} revealed={scoresFor === selected.id} onReveal={() => showScores(selected.id)} replay={replay} onReworked={setJustReworked} />}
            parts={<PartsList program={model.program} values={values} report={shown} active={activePart} onActive={(index) => setLit(index === null ? null : { key: modelKey, index })} />}
          />
        )}
      </div>
        </TabsContent>
        <TabsContent value="pair" className="pt-0">
          <MatchedPair baseline={baseline} platform={platform} baselineOptions={baselineIdeas(session)} platformOptions={platformOptions} onPick={(which, id) => setPick((p) => ({ ...p, [which]: id }))} />
        </TabsContent>
      <StageNext from="studio" />
    </Tabs>
  );
}
