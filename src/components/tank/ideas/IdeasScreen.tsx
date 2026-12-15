"use client";
// Stage 3: Ideas. Four industries around the brief, three ideas and one obvious answer in each.
// Actions: Change industries (type up to four of your own; the rest of the board is regenerated, kept ideas stay), Add industry (plus), Remove industry (minus, after asking), Shuffle industries, Shuffle ideas (per industry), Augment with AI and
// Keep (per idea, in the side panel). Every action is written to the session log by the server.
// "Your choices" (ChoiceLog) reads that log back: what was picked along the way, with Restore and Go back.
// "Industries shown" filters the map in this browser only (presentation state); it never removes an
// industry, changes the shortlist or sends anything to the server.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, Sparkles, EyeOff, Factory, Lightbulb, Plus, Shuffle, Star } from "lucide-react";
import { INDUSTRIES_MAX, type Industry } from "../../../../config/tank/industries";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { lockReason } from "@/lib/tank/flow";
import { removalEffect, shownIndustries, spreadLine } from "@/lib/tank/ideaBoard";
import { clearAll, hiddenKey, normaliseHidden, parseHidden, selectAll, selectedKey, serialiseHidden, toggleIndustry, validSelectedId, visibleIndustries } from "@/lib/tank/industryFilter";
import { shortlist, type Idea } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import ChoiceLog, { restoreKey, revertKey } from "./ChoiceLog";
import CustomIndustries from "./CustomIndustries";
import EarlierIdeas from "./EarlierIdeas";
import IdeaGraph from "./IdeaGraph";
import IdeaCards from "./IdeaCards";
import IdeaPanel from "./IdeaPanel";
import { industryStyle } from "./industryColor";
import IndustryFilter from "./IndustryFilter";
import IdeasWait from "./IdeasWait";
import ThinkingStudio from "@/components/tank/wait/ThinkingStudio";
import PracticalityMatrix from "./PracticalityMatrix";
import AskPanel from "./AskPanel";
import { askNeeding, estimateFor, moonshots } from "@/lib/tank/practicality";
import { AddIndustryDialog, RemoveIndustryDialog } from "./IndustryDialogs";
import { useStored } from "./useStored";
import { usePhoneApp } from "../LayoutPreference";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export default function IdeasScreen() {
  const { session, call, act, busy, busyKeys } = useTank();
  // The idea open in the side panel survives a trip to another stage and back (sessionStorage).
  const [storedSelected, setSelectedId] = useStored("session", selectedKey(session.id));
  // The industries hidden from the map (localStorage). Hidden, not shown, so a new industry starts shown.
  const [storedHidden, setStoredHidden] = useStored("local", hiddenKey(session.id));
  const [view, setView] = useState<"cards" | "map">("map");
  const [direction, setDirection] = useState("all");
  const comparisonRef = useRef<HTMLDetailsElement>(null);
  const viewsRef = useRef<HTMLDivElement>(null);
  const jumpTo = (target: HTMLElement | null) => {
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const compareWithChat = () => {
    if (!comparisonRef.current) return;
    comparisonRef.current.open = true;
    jumpTo(comparisonRef.current);
  };
  // "See where this places on the map": the chat run is picked out on the novelty × practicality chart.
  const matrixRef = useRef<HTMLDivElement>(null);
  const [highlightRun, setHighlightRun] = useState<string | null>(null);
  const seeOnMap = (runId: string) => {
    setHighlightRun(runId);
    requestAnimationFrame(() => jumpTo(matrixRef.current));
  };
  const backToMap = () => {
    setView("map");
    requestAnimationFrame(() => jumpTo(viewsRef.current));
  };
  const [error, setError] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Industry | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false); // the "Change industries" panel
  const [changeError, setChangeError] = useState<string | null>(null);
  // Phone app: "Explore more directions" and "Change industries" live in one bottom sheet.
  const phone = usePhoneApp();
  const [exploring, setExploring] = useState(false);

  const industries = shownIndustries(session);
  // The sample run answers at once; when the board starts empty, keep the "Making your ideas" animation up long enough to be seen.
  const [holding, setHolding] = useState(session.mode === "demo" && !industries.length && !(session.ideas_archive ?? []).length);
  useEffect(() => {
    if (!holding) return;
    const t = setTimeout(() => setHolding(false), DEMO_IDEAS_MS);
    return () => clearTimeout(t);
  }, [holding]);
  const hidden = normaliseHidden(parseHidden(storedHidden), industries.map((x) => x.id));
  // An industry that left the board (removed or shuffled away) drops out of the stored filter too.
  const cleanHidden = serialiseHidden(hidden);
  useEffect(() => {
    if (storedHidden !== null && storedHidden !== cleanHidden) setStoredHidden(cleanHidden);
  }, [storedHidden, cleanHidden, setStoredHidden]);
  const [mapSection, setMapSection] = useState<HTMLElement | null>(null);
  const setHidden = (next: string[]) => {
    setStoredHidden(serialiseHidden(next));
    // When the filter bar is stuck under the stage bar, the map above it changes height: keep the
    // bar where it is rather than leaving the reader further down the page. Instant, no animation.
    if (mapSection && mapSection.getBoundingClientRect().top < 0) requestAnimationFrame(() => mapSection.scrollIntoView({ block: "start" }));
  };

  const locked = lockReason("generate", session);
  if (locked)
    return (
      <div className="space-y-12">
        <StageHeader stage="generate" />
        <Panel className="dt-prose">
          <p>{locked}</p>
          <Button asChild variant="primary" className="mt-4">
            <Link href={`/tank/${session.id}/${session.brief ? "play" : "brief"}`}>{session.brief ? "Go to Play" : "Go to the brief"}</Link>
          </Button>
        </Panel>
      </div>
    );

  const moonshotIndustries = new Set(moonshots(session).map(r => r.idea.industry));
  const visible = visibleIndustries(industries, hidden.filter(id => !moonshotIndustries.has(id)));
  const ids = industries.map((x) => x.id);
  // Sessions from before the industry board hold ideas with no industry: list them rather than hide them.
  const earlier = session.ideas.filter((i) => !i.industry);
  const kept = shortlist(session);
  const selectedId = validSelectedId(storedSelected, session.ideas);
  const selected = session.ideas.find((i) => i.id === selectedId) ?? null;
  const working = busyKeys.some((k) => k.startsWith("ideas:"));
  const shufflingAll = busy("ideas:shuffle_industries") || busy("ideas:custom") || busy("ideas:add");
  // What a change of industries would do to the board now: unkept ideas are made again, kept or judged ones stay.
  const replaceEffect = industries.map((x) => removalEffect(session, x.id));
  const replaceGoes = replaceEffect.reduce((n, e) => n + e.goes, 0);
  const replaceStays = replaceEffect.reduce((n, e) => n + e.stays, 0);
  const shufflingOne = industries.find((x) => busy(`ideas:shuffle:${x.id}`))?.id ?? null;

  const run = async (key: string, body: Record<string, unknown>, onError: (m: string | null) => void) => {
    onError(null);
    try {
      await call("ideas", body, { key, quiet: true });
    } catch (e) {
      onError((e as Error).message);
    }
  };
  const start = () => run("ideas:start", { action: "start" }, setError);
  const shuffleIndustries = () => run("ideas:shuffle_industries", { action: "shuffle_industries" }, setError);
  const addOne = (body: { name: string; description: string } | { catalogue: string }) => run("ideas:add", { action: "add_industry", ...body }, setError);
  const removeOne = (industry: Industry) => {
    setRemoving(null);
    return run(`ideas:remove:${industry.id}`, { action: "remove_industry", industry: industry.id }, setError);
  };
  // "Change industries": the owner's own industries take places on the board and the rest of it is made
  // again (the same `custom_industries` path a first set of own industries takes). Ideas that are kept, or
  // already judged by the Sharks, stay. The change is logged as "Brought in your own industries" (ChoiceLog).
  // (The Play step's `generation_settings` refuses once ideas exist, so it cannot be used from here.)
  const changeIndustries = async (rows: { name: string; description: string }[]) => {
    setChangeError(null);
    try {
      await call("ideas", { action: "custom_industries", industries: rows }, { key: "ideas:custom", quiet: true });
      setChanging(false);
    } catch (e) {
      setChangeError((e as Error).message);
    }
  };
  const shuffleIdeas = (industry: Industry) => run(`ideas:shuffle:${industry.id}`, { action: "shuffle_ideas", industry: industry.id }, setError);
  const augment = (idea: Idea, instruction: string) => run(`ideas:augment:${idea.id}`, { action: "augment", ideaId: idea.id, instruction }, setPanelError);
  // A kept idea's 3D model starts building straight away, so the Prototype has it ready and the
  // card's preview can show the product. (In a live run this asks a model for the shape program.)
  const buildModel = (idea: Idea) => {
    if (!idea.model3d && !busy(`cad:${idea.id}`)) call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}`, quiet: true }).catch(() => {});
  };
  const toggleKeep = async (idea: Idea, onError: (message: string | null) => void) => {
    onError(null);
    const on = !idea.shortlisted;
    try {
      await act("shortlist", { ideaId: idea.id, on }, { key: `shortlist:${idea.id}`, quiet: true });
    } catch (e) {
      onError((e as Error).message);
      return;
    }
    if (on) buildModel(idea);
  };
  /** Keep from the side panel; its errors show there. */
  const keep = (idea: Idea) => toggleKeep(idea, setPanelError);
  /** The star on a card; its errors show above the board. */
  const star = (idea: Idea) => toggleKeep(idea, setError);
  const cardActions = { onKeep: star, isKeeping: (id: string) => busy(`shortlist:${id}`), isBuilding: (id: string) => busy(`cad:${id}`) };
  const select = (idea: Idea) => {
    setPanelError(null);
    setSelectedId(idea.id);
  };
  // "Your choices": put saved ideas back (their industries are shown again if the filter hid them),
  // or take an idea back to an earlier version. Neither calls a model.
  const restore = async (ideaIds: string[]) => {
    const inds = (session.ideas_archive ?? []).filter((a) => ideaIds.includes(a.idea.id)).map((a) => a.idea.industry ?? "");
    await run(restoreKey(ideaIds), { action: "restore_ideas", ideaIds }, setChoiceError);
    if (hidden.some((h) => inds.includes(h))) setStoredHidden(serialiseHidden(hidden.filter((h) => !inds.includes(h))));
  };
  const revert = (ideaId: string, replacedAt: string) => run(revertKey(replacedAt), { action: "revert_idea", ideaId, replacedAt }, setChoiceError);

  // The Explore action comes directly here; generation begins without another decision.
  if ((!industries.length && !earlier.length) || holding) return <FirstIdeas />;

  // "Change industries": inline on desktop, inside the Explore sheet in the phone app.
  const changeBody = (
    <>
      <p role="note" className="rounded-lg border border-line-strong bg-ocean px-4 py-3 text-sm text-foam">
        {replaceGoes > 0
          ? `Replacing industries makes new ideas for the board: ${replaceGoes === 1 ? "1 idea that is" : `${replaceGoes} ideas that are`} not kept will be regenerated.`
          : "Replacing industries makes new ideas for the board: the ideas that are not kept will be regenerated."}{" "}
        {replaceStays > 0 ? `${replaceStays === 1 ? "1 idea stays" : `${replaceStays} ideas stay`} as ${replaceStays === 1 ? "it is" : "they are"}: the ones you kept, and any that later steps rely on.` : "Ideas you have kept stay kept."}
      </p>
      <CustomIndustries onSubmit={changeIndustries} busy={busy("ideas:custom")} disabled={working} replacing />
      {changeError && <p role="alert" className="text-sm text-coral">{changeError}</p>}
      <Button variant="ghost" disabled={busy("ideas:custom")} onClick={() => setChanging(false)}>Cancel</Button>
    </>
  );

  // ---------- the board ----------
  return (
    <div className="space-y-8">
      <StageHeader stage="generate" title="Choose up to four ideas" intro="Read the suggestions and keep up to four. You can refine them later." />


      <div className="space-y-3">
        {working && <p role="status" className="text-sm text-mist">Updating your ideas. This may take a minute.</p>}
        {/* The shortlist: every kept idea, whatever the map is showing. */}
        <div role="group" aria-labelledby="ideas-kept" className="flex flex-wrap items-center gap-2">
          <h2 id="ideas-kept" className="mr-1 text-[15px] font-semibold text-foam">
            Ideas kept{" "}
            <span className="font-normal text-mist">
              <span className="dt-num">{kept.length}</span> of <span className="dt-num">{MAX_SHORTLIST}</span>
            </span>
          </h2>
          {kept.length === 0 && <span className="text-sm text-mist">Choose “Keep idea” on a card. Your shortlist goes on to Prototype and the Sharks.</span>}
          {kept.map((idea) => {
            const off = view === "map" && !!idea.industry && hidden.includes(idea.industry);
            return (
              <button
                key={idea.id}
                type="button"
                onClick={() => select(idea)}
                title={off ? "Its industry is hidden from the map. Open the idea" : "Open the idea"}
                style={industryStyle(session, idea.industry)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-navy px-3 text-sm font-medium text-foam transition-colors duration-200 hover:border-foam"
              >
                <Star className={cn("size-3.5 fill-current", idea.industry && "text-[var(--ind)]")} aria-hidden />
                {idea.name}
                {off && (
                  <span className="inline-flex items-center gap-1 font-normal text-mist">
                    <EyeOff className="size-3.5" aria-hidden />
                    (hidden)
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {error && (
          <p role="alert" className="text-sm text-coral">
            {error}
          </p>
        )}
      </div>


      {/* Near the top, so you can change direction or go back to an earlier choice without scrolling. */}
      {phone ? (
        <Button variant="secondary" className="w-full" aria-haspopup="dialog" onClick={() => setExploring(true)}><Factory aria-hidden /> Explore more directions</Button>
      ) : (
      <section aria-label="Explore more directions" className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy p-4">
        <span className="mr-1 text-[15px] font-semibold text-foam">Explore more directions</span>
        <Button variant="secondary" disabled={working || industries.length >= INDUSTRIES_MAX} onClick={() => setAdding(true)}><Plus aria-hidden /> Add industry</Button>
        <Button variant="secondary" disabled={working} onClick={shuffleIndustries}>{shufflingAll ? <Ping /> : <Shuffle aria-hidden />} Shuffle industries</Button>
        <Button variant="secondary" disabled={working} aria-expanded={changing} aria-controls="change-industries" onClick={() => { setChangeError(null); setChanging((on) => !on); }}><Factory aria-hidden /> Change industries</Button>
      </section>
      )}
      {phone && (
        <Dialog open={exploring} onOpenChange={(open) => { setExploring(open); if (!open) setChanging(false); }}>
          <DialogContent>
            <DialogTitle>Explore more directions</DialogTitle>
            <DialogDescription>Ideas you kept stay kept.</DialogDescription>
            <div className="mt-4 grid gap-3">
              <Button variant="secondary" disabled={working || industries.length >= INDUSTRIES_MAX} onClick={() => { setExploring(false); setAdding(true); }}><Plus aria-hidden /> Add industry</Button>
              <Button variant="secondary" disabled={working} onClick={() => { setExploring(false); void shuffleIndustries(); }}>{shufflingAll ? <Ping /> : <Shuffle aria-hidden />} Shuffle industries</Button>
              <Button variant="secondary" disabled={working} aria-expanded={changing} aria-controls="change-industries" onClick={() => { setChangeError(null); setChanging((on) => !on); }}><Factory aria-hidden /> Change industries</Button>
            </div>
            {changing && <div id="change-industries" className="mt-4 space-y-4">{changeBody}</div>}
          </DialogContent>
        </Dialog>
      )}
      {!phone && changing && (
        <Panel id="change-industries" className="space-y-4">
          {changeBody}
        </Panel>
      )}
      <ChoiceLog session={session} onRestore={restore} onRevert={revert} onOpen={select} onKeep={star} isBusy={busy} working={working} error={choiceError} />
      {industries.length > 0 && (
        <div ref={viewsRef} tabIndex={-1} aria-label="Idea map and card views" className="scroll-mt-[120px] flex flex-wrap items-end justify-between gap-4">
          {view === "cards" && <label className="flex flex-col gap-2 text-sm text-mist-hi">
            Directions
            <select value={industries.some((i) => i.id === direction) ? direction : "all"} onChange={(e) => setDirection(e.target.value)} className="min-h-11 rounded-lg border border-line bg-navy px-3 text-base text-foam">
              <option value="all">All directions</option>
              {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>}
          <div role="group" aria-label="Idea view" className="flex gap-2">
            <Button variant={view === "map" ? "secondary" : "ghost"} aria-pressed={view === "map"} onClick={() => setView("map")}>Idea map</Button>
            <Button variant={view === "cards" ? "secondary" : "ghost"} aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</Button>
          </div>
          <Button variant="secondary" onClick={compareWithChat} aria-controls="ai-chat-comparison" className="bg-deck-lavender whitespace-normal text-left hover:bg-deck-lavender/80">
            <Sparkles aria-hidden />
            Compared to just chatting with AI?
          </Button>
        </div>
      )}
      {(shufflingAll || shufflingOne) && (
        <ThinkingStudio
          compact
          live={session.mode === "live"}
          label={shufflingOne ? `Shuffling the ideas for ${industries.find((x) => x.id === shufflingOne)?.name ?? "this industry"}` : "Shuffling in new industries and their ideas"}
          detail="Your kept ideas stay on the board."
        />
      )}
      {view === "cards" && <IdeaCards session={session} industries={industries.filter((i) => moonshotIndustries.has(i.id) || direction === "all" || !industries.some((d) => d.id === direction) || i.id === direction)} onSelect={select} onKeep={star} isKeeping={cardActions.isKeeping} onShuffle={shuffleIdeas} onRemove={setRemoving} working={working} canRemove={industries.length > 1} />}
      {view === "map" && industries.length > 0 && (
        <section ref={setMapSection} aria-label="Idea map" className="scroll-mt-[101px] space-y-4">
          {/* Stays under the stage bar (about 100px tall) while the map scrolls; in the page flow on phones. */}
          <IndustryFilter
            industries={industries}
            board={session}
            protectedIds={industries.filter(i => moonshotIndustries.has(i.id)).map(i => i.id)}
            hidden={hidden.filter(id => !moonshotIndustries.has(id))}
            onToggle={(id) => setHidden(toggleIndustry(hidden, id, ids))}
            onSelectAll={() => setHidden(selectAll())}
            onClearAll={() => setHidden(clearAll(ids))}
            className="workspace-filter -mx-6 border-b border-line bg-abyss px-6 py-3 md:sticky md:top-[101px] md:z-20 lg:-mx-8 lg:px-8"
          />
          {visible.length > 0 ? (
            <div className={shufflingAll ? "pointer-events-none opacity-50" : undefined} aria-busy={shufflingAll}>
              <IdeaGraph session={session} industries={visible} selectedId={selectedId} onSelect={select} onShuffleIdeas={shuffleIdeas} onRemove={setRemoving} canRemove={industries.length > 1} shuffling={shufflingOne} working={working} {...cardActions} />
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line-strong px-6 py-10">
              <p className="text-[15px] text-foam">Select an industry to see its ideas.</p>
              <p className="text-sm text-mist">Hiding industries only changes this map. Nothing is removed, and kept ideas stay kept.</p>
              <Button variant="secondary" onClick={() => setHidden(selectAll())}>
                Select all
              </Button>
            </div>
          )}
        </section>
      )}
      {/* The chart and the direct AI chat sit together: answers asked below appear on the chart as purple diamonds. */}
      <div ref={matrixRef} tabIndex={-1} aria-label="Novelty and practicality chart" className="scroll-mt-[120px] rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-violet-600">
        <PracticalityMatrix session={session} onSelect={select} onKeep={star} isKeeping={cardActions.isKeeping} highlightRun={highlightRun} />
      </div>
      {(session.ideas.some(i => !estimateFor(session, i)) || askNeeding(session).length > 0) && <Button variant="ghost" disabled={busy("practicality")} onClick={() => call("practicality").catch(() => {})}>{busy("practicality") ? "Estimating practicality…" : "Retry AI practicality estimates"}</Button>}
      <details ref={comparisonRef} id="ai-chat-comparison" tabIndex={-1} className="scroll-mt-[120px] border-t border-line pt-4">
        <summary className="min-h-11 cursor-pointer font-medium text-mist-hi">Compare with AI chat</summary>
        <div className="space-y-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-mist">Ask the same question directly. See how its answers compare with your ideas.</p>
            <Button variant="ghost" onClick={backToMap}><ArrowUp aria-hidden /> Back to idea map</Button>
          </div>
          <AskPanel session={session} onSeeOnMap={seeOnMap} />
          <details className="text-sm text-mist">
            <summary className="min-h-11 cursor-pointer py-3">How the comparison works</summary>
            <div className="space-y-3 pb-3">
              <p>Novelty compares with baseline AI answers. Product references do not affect the scores.</p>
              <a href="/resources#screen-3" target="_blank" rel="noopener noreferrer" className="dt-link">See formulas, reference sources and scoring limits</a>
              <p>{spreadLine(session)}</p>

            </div>
          </details>
          <Button variant="ghost" onClick={backToMap}><ArrowUp aria-hidden /> Back to idea map</Button>
        </div>
      </details>
      {earlier.length > 0 && <EarlierIdeas session={session} ideas={earlier} selectedId={selectedId} onSelect={select} {...cardActions} />}
      {industries.length === 0 && (
        <div className="space-y-3 border-t border-line pt-6">
          <p className="text-sm text-mist">This session was made before ideas were grouped by industry. You can add four industries with new ideas; the earlier ideas above stay as they are.</p>
          {busy("ideas:start") ? (
            <IdeasWait label="Making ideas by industry" live={session.mode === "live"} />
          ) : (
            <Button variant="secondary" disabled={working} onClick={start}>
              <Lightbulb aria-hidden />
              Add ideas by industry
            </Button>
          )}
        </div>
      )}

      <AddIndustryDialog open={adding} onOpenChange={setAdding} shownIds={industries.map((x) => x.id)} onAdd={addOne} />
      <RemoveIndustryDialog
        industry={removing}
        goes={removing ? removalEffect(session, removing.id).goes : 0}
        stays={removing ? removalEffect(session, removing.id).stays : 0}
        onConfirm={removeOne}
        onCancel={() => setRemoving(null)}
      />

      <IdeaPanel
        key={selected ? `${selected.id}.${selected.earlier?.length ?? 0}` : "none"}
        session={session}
        idea={selected}
        onClose={() => setSelectedId(null)}
        onKeep={keep}
        onAugment={augment}
        keeping={!!selected && busy(`shortlist:${selected.id}`)}
        augmenting={!!selected && busy(`ideas:augment:${selected.id}`)}
        working={working}
        error={panelError}
      />

      <StageNext from="generate" label={`Continue with ${kept.length} ${kept.length === 1 ? "idea" : "ideas"}`} note="Next: inspect your prototypes, or go straight to the Sharks from there." />
    </div>
  );
}

/** How long the sample run shows the "Making your ideas" animation (it has no model to wait for). */
const DEMO_IDEAS_MS = 8000;

function FirstIdeas() {
  const { session, call } = useTank();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const generate = () => {
    setError(null);
    call("ideas", session.generation_industries?.length ? { action: "custom_industries", industries: session.generation_industries } : { action: "start" }, { quiet: true }).catch(e => setError(e.message));
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    generate();
    // This is one request on entry; provider updates must not restart generation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="space-y-6"><StageHeader stage="generate" title="Making your ideas" intro="Your what-if is guiding a set of ideas for your brief." />{error ? <div role="alert"><p>{error}</p><Button onClick={generate} className="mt-4">Try generating again</Button></div> : <IdeasWait label="Making your ideas" live={session.mode === "live"} />}</div>;
}
