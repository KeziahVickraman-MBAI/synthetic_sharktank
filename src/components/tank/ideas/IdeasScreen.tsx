"use client";
// Stage 3: Ideas. Four industries around the brief, three ideas and one obvious answer in each.
// Exactly four actions: Shuffle industries, Shuffle ideas (per industry), Augment with AI and
// Keep (per idea, in the side panel). Every action is written to the session log by the server.
import { useState } from "react";
import Link from "next/link";
import { Lightbulb, Shuffle, Star } from "lucide-react";
import type { Industry } from "../../../../config/tank/industries";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { lockReason } from "@/lib/tank/flow";
import { shownIndustries, spreadLine } from "@/lib/tank/ideaBoard";
import { shortlist, type Idea } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import IdeaGraph from "./IdeaGraph";
import IdeaPanel from "./IdeaPanel";

const INTRO = "Your ideas, grouped by industry: the kind of AI-native device each one is, like an AI note-taker or an AI translator. Each industry also shows the obvious answer, in grey, so you can see how far your ideas have moved.";

export default function IdeasScreen() {
  const { session, call, act, busy, busyKeys } = useTank();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  const locked = lockReason("generate", session);
  if (locked)
    return (
      <div className="space-y-12">
        <StageHeader stage="generate" intro={INTRO} />
        <Panel className="dt-prose">
          <p>{locked}</p>
          <Button asChild variant="primary" className="mt-4">
            <Link href={`/tank/${session.id}/${session.brief ? "play" : "brief"}`}>{session.brief ? "Go to Explore" : "Go to the brief"}</Link>
          </Button>
        </Panel>
      </div>
    );

  const industries = shownIndustries(session);
  const kept = shortlist(session);
  const selected = session.ideas.find((i) => i.id === selectedId) ?? null;
  const live = session.mode === "live";
  const working = busyKeys.some((k) => k.startsWith("ideas:"));
  const shufflingAll = busy("ideas:shuffle_industries");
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
  const shuffleIdeas = (industry: Industry) => run(`ideas:shuffle:${industry.id}`, { action: "shuffle_ideas", industry: industry.id }, setError);
  const augment = (idea: Idea, instruction: string) => run(`ideas:augment:${idea.id}`, { action: "augment", ideaId: idea.id, instruction }, setPanelError);
  const keep = async (idea: Idea) => {
    setPanelError(null);
    try {
      await act("shortlist", { ideaId: idea.id, on: !idea.shortlisted }, { key: `shortlist:${idea.id}`, quiet: true });
    } catch (e) {
      setPanelError((e as Error).message);
    }
  };
  const select = (idea: Idea) => {
    setPanelError(null);
    setSelectedId(idea.id);
  };

  // ---------- before the first ideas ----------
  if (!industries.length)
    return (
      <div className="space-y-12">
        <StageHeader stage="generate" intro={INTRO} />
        <div className="dt-prose space-y-6">
          <h2 className="text-3xl">Four industries, three ideas in each.</h2>
          <p className="text-mist-hi">The industries are picked to fit your brief. Every idea is pushed through your what-if{session.brief?.provocation ? `, “${session.brief.provocation.title}”,` : ""} and a distant analogy.</p>
          {busy("ideas:start") ? (
            <Sonar label="Making your ideas" detail={live ? "The connected models are writing ideas for four industries. This can take a minute or two." : "Laying out four industries and their ideas."} className="items-start text-left" />
          ) : (
            <Button variant="primary" size="lg" onClick={start}>
              <Lightbulb aria-hidden />
              Show ideas
            </Button>
          )}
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
      <StageHeader stage="generate" intro={INTRO}>
        <Button variant="secondary" disabled={working} onClick={shuffleIndustries}>
          {shufflingAll ? <Ping /> : <Shuffle aria-hidden />}
          {shufflingAll ? "Shuffling" : "Shuffle industries"}
        </Button>
      </StageHeader>

      <div className="space-y-3">
        <p className="text-[15px] text-mist-hi" aria-live="polite">
          {shufflingAll
            ? live
              ? "Finding four other industries. The models are writing their ideas, which can take a minute or two."
              : "Finding four other industries and their ideas."
            : (spreadLine(session) ?? "Measuring how far your ideas are from the obvious answers.")}{" "}
          <span className="text-mist">Each number is an idea&rsquo;s novelty out of 100. Select an idea to read it, keep it or improve it.</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <p className="dt-label mr-1">
            Kept <span className="dt-num">{kept.length}</span> of {MAX_SHORTLIST}
          </p>
          {kept.length === 0 && <span className="text-sm text-mist">Nothing kept yet. Kept ideas go on to Prototype and the Sharks.</span>}
          {kept.map((idea) => (
            <button
              key={idea.id}
              type="button"
              onClick={() => select(idea)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-navy px-3 text-sm font-medium text-foam transition-colors duration-200 hover:border-foam"
            >
              <Star className="size-3.5 fill-current" aria-hidden />
              {idea.name}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="text-sm text-coral">
            {error}
          </p>
        )}
      </div>

      <div className={shufflingAll ? "pointer-events-none opacity-50" : undefined} aria-busy={shufflingAll}>
        <IdeaGraph session={session} industries={industries} selectedId={selectedId} onSelect={select} onShuffleIdeas={shuffleIdeas} shuffling={shufflingOne} working={working} />
      </div>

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

      <StageNext from="generate" />
    </div>
  );
}
