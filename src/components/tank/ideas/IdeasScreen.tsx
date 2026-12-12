"use client";
// Stage 3: Ideas. Four industries around the brief, three ideas and one obvious answer in each.
// Actions: Use your own industries, Add industry (plus), Remove industry (minus, after asking), Shuffle industries, Shuffle ideas (per industry), Augment with AI and
// Keep (per idea, in the side panel). Every action is written to the session log by the server.
// "Your choices" (ChoiceLog) reads that log back: what was picked along the way, with Restore and Go back.
// "Industries shown" filters the map in this browser only (presentation state); it never removes an
// industry, changes the shortlist or sends anything to the server.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, Sparkles, EyeOff, Lightbulb, Plus, Settings2, Shuffle, Star } from "lucide-react";
import { INDUSTRIES_MAX, type Industry } from "../../../../config/tank/industries";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { lockReason } from "@/lib/tank/flow";
import { plainChatFresh, removalEffect, shownIndustries, spreadLine } from "@/lib/tank/ideaBoard";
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
import { OpenComparePanel } from "@/components/tank/OpenModelPicker";
import IdeaGraph from "./IdeaGraph";
import IdeaCards from "./IdeaCards";
import IdeaPanel from "./IdeaPanel";
import { industryStyle } from "./industryColor";
import IndustryFilter from "./IndustryFilter";
import IdeasWait from "./IdeasWait";
import ShelfChart, { ShelfSummary } from "./ShelfChart";
import { AddIndustryDialog, RemoveIndustryDialog } from "./IndustryDialogs";
import { useStored } from "./useStored";

export default function IdeasScreen() {
  const { session, status, call, act, busy, busyKeys } = useTank();
  // The idea open in the side panel survives a trip to another stage and back (sessionStorage).
  const [storedSelected, setSelectedId] = useStored("session", selectedKey(session.id));
  // The industries hidden from the map (localStorage). Hidden, not shown, so a new industry starts shown.
  const [storedHidden, setStoredHidden] = useStored("local", hiddenKey(session.id));
  const [showModels, setShowModels] = useState(false);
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
  const backToMap = () => {
    setView("map");
    requestAnimationFrame(() => jumpTo(viewsRef.current));
  };
  const [error, setError] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Industry | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);

  const industries = shownIndustries(session);
  const hidden = normaliseHidden(parseHidden(storedHidden), industries.map((x) => x.id));
  // An industry that left the board (removed or shuffled away) drops out of the stored filter too.
  const cleanHidden = serialiseHidden(hidden);
  useEffect(() => {
    if (storedHidden !== null && storedHidden !== cleanHidden) setStoredHidden(cleanHidden);
  }, [storedHidden, cleanHidden, setStoredHidden]);
  // Ask the plain chat question as soon as the page opens, so "Show ideas" does not wait for it. The
  // reply is not put on screen (a late reply must never overwrite a newer board): the server keeps it.
  const needsPlain = session.mode === "live" && !!session.brief && !session.industries?.length && !plainChatFresh(session);
  const prepared = useRef(false);
  useEffect(() => {
    if (!needsPlain || prepared.current) return;
    prepared.current = true;
    void fetch("/api/tank/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: session.id, action: "prepare" }) }).catch(() => {});
  }, [needsPlain, session.id]);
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
            <Link href={`/tank/${session.id}/${session.brief ? "play" : "brief"}`}>{session.brief ? "Go to Explore" : "Go to the brief"}</Link>
          </Button>
        </Panel>
      </div>
    );

  const visible = visibleIndustries(industries, hidden);
  const ids = industries.map((x) => x.id);
  // Sessions from before the industry board hold ideas with no industry: list them rather than hide them.
  const earlier = session.ideas.filter((i) => !i.industry);
  const kept = shortlist(session);
  const selectedId = validSelectedId(storedSelected, session.ideas);
  const selected = session.ideas.find((i) => i.id === selectedId) ?? null;
  const live = session.mode === "live";
  const working = busyKeys.some((k) => k.startsWith("ideas:"));
  const shufflingAll = busy("ideas:shuffle_industries") || busy("ideas:custom") || busy("ideas:add");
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
  const useOwn = (rows: { name: string; description: string }[]) => run("ideas:custom", { action: "custom_industries", industries: rows }, setError);
  const addOne = (body: { name: string; description: string } | { catalogue: string }) => run("ideas:add", { action: "add_industry", ...body }, setError);
  const removeOne = (industry: Industry) => {
    setRemoving(null);
    return run(`ideas:remove:${industry.id}`, { action: "remove_industry", industry: industry.id }, setError);
  };
  const compare = () => run("ideas:compare", { action: "compare_open" }, setCompareError);
  // "Compare GLM and Kimi", behind "Model settings" so the map comes first.
  const liveCount = status?.providers.filter((p) => p.live).length ?? 0;
  const hfLive = !!status?.providers.some((p) => (p.id === "glm" || p.id === "kimi") && p.live);
  const modelLine = (
    <p className="text-sm text-mist">
      {live ? `Live run · ${liveCount} of 3 models (Claude, GLM, Kimi) connected.` : "Sample run: scripted answers from Claude, GLM and Kimi, no model is called."}
      {showModels ? "" : busy("ideas:compare") ? " Comparing GLM and Kimi; the result will be in Model settings." : session.open_compare ? " A comparison of GLM and Kimi is in Model settings." : ""}
    </p>
  );
  const modelsButton = (
    <Button variant="ghost" aria-expanded={showModels} aria-controls="model-settings" onClick={() => setShowModels((v) => !v)}>
      <Settings2 aria-hidden />
      {showModels ? "Hide model settings" : "Model settings"}
    </Button>
  );
  const modelSettings = showModels && (
    <section id="model-settings" aria-label="Model settings" className="space-y-4 rounded-xl border border-line bg-navy p-5">
      <OpenComparePanel
        result={session.open_compare ?? null}
        onRun={compare}
        running={busy("ideas:compare")}
        error={compareError}
        unavailable={live && status && !hfLive ? "Neither GLM nor Kimi is connected. Add HF_TOKEN to .env.local and restart." : null}
      />
    </section>
  );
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

  // ---------- before the first ideas ----------
  if (!industries.length && !earlier.length)
    return (
      <div className="space-y-12">
        <StageHeader stage="generate" />
        <div className="dt-prose space-y-6">
          <h2 className="text-3xl">Where could your product go?</h2>
          <p className="text-mist-hi">We look at a few kinds of device that suit the people in your brief, and sketch a handful of ideas for each. Every idea is nudged by your what-if{session.brief?.provocation ? `, “${session.brief.provocation.title}”,` : ""} and by a borrowed idea from an unrelated field, so you get more than the obvious answer.</p>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {modelLine}
              {modelsButton}
            </div>
            {modelSettings}
          </div>
          {busy("ideas:start") || busy("ideas:custom") ? (
            <IdeasWait label="Making your ideas" live={live} />
          ) : (
            <Button variant="primary" size="lg" onClick={start}>
              <Lightbulb aria-hidden />
              Show ideas
            </Button>
          )}
          {!busy("ideas:start") && !busy("ideas:custom") && <CustomIndustries onSubmit={useOwn} busy={false} disabled={working} replacing={false} className="max-w-[640px] border-t border-line pt-6" />}
          {error && (
            <p role="alert" className="text-sm text-coral">
              {error}
            </p>
          )}
        </div>
      </div>
    );

  // ---------- the board ----------
  return (
    <div className="space-y-8">
      <StageHeader stage="generate" title="Choose the ideas worth taking forward" intro="Read the suggestions and keep up to four. You can refine them later." />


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
          <Button variant="outline" onClick={compareWithChat} aria-controls="ai-chat-comparison" className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 whitespace-normal text-left">
            <Sparkles aria-hidden />
            Compared to just chatting with AI?
          </Button>
        </div>
      )}
      {view === "cards" && <IdeaCards session={session} industries={industries.filter((i) => direction === "all" || !industries.some((d) => d.id === direction) || i.id === direction)} onSelect={select} onKeep={star} isKeeping={cardActions.isKeeping} onShuffle={shuffleIdeas} onRemove={setRemoving} working={working} canRemove={industries.length > 1} />}
      {view === "map" && industries.length > 0 && (
        <section ref={setMapSection} aria-label="Idea map" className="scroll-mt-[101px] space-y-4">
          {/* Stays under the stage bar (about 100px tall) while the map scrolls; in the page flow on phones. */}
          <IndustryFilter
            industries={industries}
            board={session}
            hidden={hidden}
            onToggle={(id) => setHidden(toggleIndustry(hidden, id, ids))}
            onSelectAll={() => setHidden(selectAll())}
            onClearAll={() => setHidden(clearAll(ids))}
            className="-mx-6 border-b border-line bg-abyss px-6 py-3 md:sticky md:top-[101px] md:z-20 lg:-mx-8 lg:px-8"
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
      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-medium text-mist-hi">Explore more directions and model settings</summary>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" disabled={working || industries.length >= INDUSTRIES_MAX} onClick={() => setAdding(true)}><Plus aria-hidden /> Add industry</Button>
          <Button variant="secondary" disabled={working} onClick={shuffleIndustries}>{shufflingAll ? <Ping /> : <Shuffle aria-hidden />} Shuffle industries</Button>
          {modelsButton}
        </div>
        <div className="mt-3 space-y-3">{modelLine}{modelSettings}</div>
      </details>
      <details ref={comparisonRef} id="ai-chat-comparison" tabIndex={-1} className="scroll-mt-[120px] border-t border-line pt-4">
        <summary className="min-h-11 cursor-pointer font-medium text-mist-hi">Compare with AI chat</summary>
        <div className="space-y-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-mist">Ask the same question directly. See how its answers compare with your ideas.</p>
            <Button variant="ghost" onClick={backToMap}><ArrowUp aria-hidden /> Back to idea map</Button>
          </div>
          <ShelfChart session={session} ideas={session.ideas} selectedId={selectedId} onSelect={select} />
          <details className="text-sm text-mist">
            <summary className="min-h-11 cursor-pointer py-3">How the comparison works</summary>
            <div className="space-y-3 pb-3">
              <p>Novelty compares with baseline AI answers; shelf distance compares with reference products.</p>
              <a href="/resources#resource-metrics" target="_blank" rel="noopener noreferrer" className="dt-link">See formulas, reference sources and scoring limits</a>
              <p>{spreadLine(session)}</p>
              <ShelfSummary session={session} />
            </div>
          </details>
          <Button variant="ghost" onClick={backToMap}><ArrowUp aria-hidden /> Back to idea map</Button>
        </div>
      </details>
      <ChoiceLog session={session} onRestore={restore} onRevert={revert} onOpen={select} onKeep={star} isBusy={busy} working={working} error={choiceError} />
      {earlier.length > 0 && <EarlierIdeas session={session} ideas={earlier} selectedId={selectedId} onSelect={select} {...cardActions} />}
      {industries.length === 0 && (
        <div className="space-y-3 border-t border-line pt-6">
          <p className="text-sm text-mist">This session was made before ideas were grouped by industry. You can add four industries with new ideas; the earlier ideas above stay as they are.</p>
          {busy("ideas:start") ? (
            <IdeasWait label="Making ideas by industry" live={live} />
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
