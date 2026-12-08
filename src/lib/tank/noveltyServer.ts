// Stage 4 on the server: embed the ideas, then measure them (documentation/BUILD.md section 5.6).
// Vectors are kept beside the session (getVectors / saveVectors). They are never put in the
// session and never sent to the browser.
import "server-only";
import { backendHealth, embedTexts } from "./backend";
import { computeNovelty, lexicalEmbed, LEXICAL_ENGINE, textHash } from "./novelty";
import { getTank, getVectors, logTankEvent, mutateTank, saveVectors, type VectorStore } from "./store";
import { baselineIdeas, ideaText, type Idea, type TankSession } from "./types";

// One measurement at a time per session, so two calls can never overwrite each other's vectors.
const g = globalThis as typeof globalThis & { __tankNoveltyQueues?: Map<string, Promise<unknown>> };
const queues = (g.__tankNoveltyQueues ??= new Map());

function inTurn<T>(id: string, work: () => Promise<T>): Promise<T> {
  const run = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(work);
  queues.set(id, run);
  return run.finally(() => {
    if (queues.get(id) === run) queues.delete(id);
  });
}

/** One vector per text, all the same length, all finite numbers. */
function usable(vectors: unknown, count: number): vectors is number[][] {
  if (!Array.isArray(vectors) || vectors.length !== count) return false;
  const dim = Array.isArray(vectors[0]) ? vectors[0].length : 0;
  return count === 0 || (dim > 0 && vectors.every((v) => Array.isArray(v) && v.length === dim && v.every((x) => typeof x === "number" && Number.isFinite(x))));
}

/**
 * A vector for every idea, all from ONE engine. Ideas whose text has not changed keep their
 * stored vector. The semantic model is used whenever the Python service has one; if the stored
 * vectors came from a different engine, everything is embedded again with the current one.
 */
export async function embedIdeas(ideas: Idea[], stored: VectorStore | null): Promise<VectorStore> {
  const texts = ideas.map(ideaText);
  const hashes = texts.map(textHash);
  const fresh = (store: VectorStore, k: number) => store.vectors[ideas[k].id]?.text_hash === hashes[k];
  const build = (engine: string, pick: (k: number) => number[]): VectorStore => ({ engine, vectors: Object.fromEntries(ideas.map((idea, k) => [idea.id, { text_hash: hashes[k], v: pick(k) }])) });
  const everyIdea = ideas.map((_, k) => k);

  const health = await backendHealth();
  if (health) {
    const kept = stored && stored.engine !== LEXICAL_ENGINE ? stored : null; // semantic vectors worth keeping
    const changed = kept && health.embed_engine && health.embed_engine !== kept.engine; // a different model is running now
    let need = kept && !changed ? everyIdea.filter((k) => !fresh(kept, k)) : everyIdea;
    if (kept && !changed && !need.length) return build(kept.engine, (k) => kept.vectors[ideas[k].id].v);
    let answer = await embedTexts(need.map((k) => texts[k]));
    if (answer && kept && need.length < ideas.length && answer.engine !== kept.engine) {
      need = everyIdea; // never mix engines in one measurement
      answer = await embedTexts(texts);
    }
    if (answer && usable(answer.vectors, need.length)) {
      const got = new Map(need.map((k, at) => [k, answer.vectors[at]]));
      return build(answer.engine, (k) => got.get(k) ?? kept!.vectors[ideas[k].id].v);
    }
  }

  // The embedding service is off (or has no model). Stored vectors that still cover every idea
  // are an honest measurement as they are; otherwise fall back to the word-based measure.
  if (stored && everyIdea.every((k) => fresh(stored, k))) return build(stored.engine, (k) => stored.vectors[ideas[k].id].v);
  const lexical = lexicalEmbed(texts); // one call for all texts: the word weights depend on the whole list
  return build(LEXICAL_ENGINE, (k) => lexical[k]);
}

/** POST /api/tank/novelty: embed any idea that needs it, then recompute `session.novelty`. */
export function measureNovelty(id: string): Promise<TankSession> {
  return inTurn(id, async () => {
    let session = await getTank(id);
    for (let round = 0; round < 3; round++) {
      // Without baseline ideas there is no yardstick: leave novelty as it is.
      if (!baselineIdeas(session).length) return session;
      const store = await embedIdeas(session.ideas, await getVectors(id)); // slow work, outside mutateTank
      await saveVectors(id, store);
      const state = { settled: false };
      session = await mutateTank(id, (s) => {
        // Use the ideas present NOW that have an up-to-date vector.
        const vectors: Record<string, number[]> = {};
        for (const idea of s.ideas) {
          const entry = store.vectors[idea.id];
          if (entry && entry.text_hash === textHash(ideaText(idea))) vectors[idea.id] = entry.v;
        }
        const result = computeNovelty(s.ideas, vectors, store.engine);
        if (!result) {
          state.settled = true;
          return;
        }
        s.novelty = result;
        state.settled = result.n === s.ideas.length; // false when an idea arrived while we were embedding: go round again
        logTankEvent(s, "novelty_measured", {
          engine: result.engine,
          n: result.n,
          baseline_diversity: result.sets.baseline?.diversity ?? null,
          platform_diversity: result.sets.platform?.diversity ?? null,
          uplift: result.uplift,
          baseline_radius: result.baseline_radius,
        });
      });
      if (state.settled) break;
    }
    return session;
  });
}
