// Stage 2 (Explore): deal four what-if cards, or reveal three wild-card personas.
// The model call happens first; the result is applied inside mutateTank (BUILD.md section 3).
import "server-only";
import { UserError } from "./api";
import { briefText } from "./brief";
import { EXAMPLE_CARDS, EXAMPLE_PERSONAS } from "./demo/example";
import { callModel, pickProvider } from "./llm";
import { DEAL_MS, QUICK } from "./speed";
import { DEAL_KINDS, checkHand, checkPersonas, demoDeal, demoWildcard, playLocked, tidyText, type CardDraft, type PersonaDraft } from "./playDeck";
import { getTank, logTankEvent, mutateTank, newId } from "./store";
import { CardsOutput, PersonasOutput, type Persona, type Provocation, type TankSession } from "./types";

/** Demo sessions (and MOCK_AI=true) are scripted: the cards come from the deck, not a model. */
const scripted = (s: TankSession) => s.mode === "demo" || process.env.MOCK_AI?.trim() === "true";

function assertOpen(s: TankSession, what: string): asserts s is TankSession & { brief: NonNullable<TankSession["brief"]> } {
  if (!s.brief) throw new UserError("Confirm your brief first.");
  if (playLocked(s)) throw new UserError(`${what} are locked once ideas exist. Start a new session to try others.`);
}

// One deal at a time per session, so a second request waits for the first and never repeats its cards.
const g = globalThis as typeof globalThis & { __tankPlayQueues?: Map<string, Promise<unknown>> };
const queues = (g.__tankPlayQueues ??= new Map());
async function oneAtATime<T>(key: string, work: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(work);
  queues.set(key, run);
  try {
    return await run;
  } finally {
    if (queues.get(key) === run) queues.delete(key);
  }
}

const freshId = (prefix: string, taken: Set<string>) => {
  let id = newId(prefix);
  while (taken.has(id)) id = newId(prefix);
  taken.add(id);
  return id;
};

export function dealCards(id: string): Promise<TankSession> {
  return oneAtATime(`${id}:deal`, async () => {
    const s = await getTank(id);
    assertOpen(s, "The cards");
    const deck = scripted(s) ? demoDeal(s) : null;
    if (scripted(s) && !deck) throw new UserError("That was the whole deck: there are no new cards left. Pick one of the cards you have seen, or write your own what-if.");

    const { data, model, demo, prompt_version } = await callModel({
      sessionId: s.id,
      mode: s.mode,
      provider: scripted(s) ? "claude" : await pickProvider(s.mode),
      stage: "play:deal",
      promptId: "tank_rulebreak",
      vars: { brief: briefText(s.brief), dealt: s.play.cards.map((c) => `- ${c.title}`).join("\n") || "(none yet)" },
      schema: CardsOutput,
      check: (d) => checkHand(d.cards, s.play.cards),
      demo: () => deck ?? { cards: [] },
      meta: { deal: s.play.deals + 1 },
      effort: QUICK, // four short cards: answer straight away
      deadline: Date.now() + DEAL_MS,
    });
    const drafts: CardDraft[] = DEAL_KINDS.map((k) => data.cards.find((c) => c.kind === k)!).map((c) => ({ kind: c.kind, title: tidyText(c.title, 80).replace(/[.:]+$/, ""), text: tidyText(c.text, 400) }));

    return mutateTank(id, (now) => {
      assertOpen(now, "The cards");
      if (checkHand(drafts, now.play.cards)) throw new UserError("Those cards were dealt a moment ago. Deal again for a new hand.");
      const taken = new Set(now.play.cards.map((c) => c.id));
      const cards: Provocation[] = drafts.map((d) => {
        const example = demo ? EXAMPLE_CARDS.find((e) => e.title === d.title && e.text === d.text && !taken.has(e.id)) : undefined;
        if (example) taken.add(example.id);
        return { id: example?.id ?? freshId("card", taken), ...d, source: demo ? "deck" : "ai" };
      });
      now.play.cards.push(...cards);
      now.play.deals += 1;
      now.prompt_versions_used["tank_rulebreak"] = prompt_version;
      logTankEvent(now, "cards_dealt", { deal: now.play.deals, model, demo, cards: cards.map((c) => ({ id: c.id, kind: c.kind, title: c.title })) });
    });
  });
}

export function dealWildcard(id: string): Promise<TankSession> {
  return oneAtATime(`${id}:wildcard`, async () => {
    const s = await getTank(id);
    assertOpen(s, "The personas");
    const deck = scripted(s) ? demoWildcard(s) : null;
    if (scripted(s) && !deck) throw new UserError("You have met everyone in the deck: there are no new personas left. Pick one you have seen, or carry on without one.");

    const { data, model, demo, prompt_version } = await callModel({
      sessionId: s.id,
      mode: s.mode,
      provider: scripted(s) ? "claude" : await pickProvider(s.mode),
      stage: "play:wildcard",
      promptId: "tank_personas",
      vars: { brief: briefText(s.brief), dealt: s.play.personas.map((p) => `- ${p.name}`).join("\n") || "(none yet)" },
      schema: PersonasOutput,
      check: (d) => checkPersonas(d.personas, s.play.personas),
      demo: () => deck ?? { personas: [] },
      meta: { wildcard: s.play.wildcards + 1 },
      effort: QUICK,
      deadline: Date.now() + DEAL_MS,
    });
    const drafts: PersonaDraft[] = data.personas.map((p) => ({ name: tidyText(p.name, 80).replace(/[.:]+$/, ""), world: tidyText(p.world, 120).replace(/\.$/, ""), lens: tidyText(p.lens, 400) }));

    return mutateTank(id, (now) => {
      assertOpen(now, "The personas");
      if (checkPersonas(drafts, now.play.personas)) throw new UserError("Those personas were dealt a moment ago. Try the wild card again.");
      const taken = new Set(now.play.personas.map((p) => p.id));
      const personas: Persona[] = drafts.map((d) => {
        const example = demo ? EXAMPLE_PERSONAS.find((e) => e.name === d.name && e.lens === d.lens && !taken.has(e.id)) : undefined;
        if (example) taken.add(example.id);
        return { id: example?.id ?? freshId("persona", taken), ...d, source: demo ? "deck" : "ai" };
      });
      now.play.personas.push(...personas);
      now.play.wildcards += 1;
      now.prompt_versions_used["tank_personas"] = prompt_version;
      logTankEvent(now, "wildcard_dealt", { wildcard: now.play.wildcards, model, demo, personas: personas.map((p) => ({ id: p.id, name: p.name })) });
    });
  });
}
