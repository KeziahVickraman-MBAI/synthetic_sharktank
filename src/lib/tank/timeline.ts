// The log of everything: the session's events as ordered, human-readable steps. Pure: safe on the
// server, in the browser and in tests. Every action the user takes writes an event (see
// actions.ts, ideaBoard.ts, play.ts, cad.ts, panelServer.ts); this file only puts them into words.
import type { TankEvent, TankSession } from "./types";

export type TimelineKind = "brief" | "explore" | "industries" | "ideas" | "shuffle" | "augment" | "keep" | "novelty" | "prototype" | "sharks" | "plan" | "problem" | "other";

export interface TimelineStep {
  at: string; // ISO time of the event
  kind: TimelineKind;
  title: string; // what happened, in one short line
  detail: string; // the specifics, in a sentence or two ("" when there is nothing to add)
  ideaIds: string[]; // the ideas this step is about (ids that still exist in the session, or did when it happened)
}

type D = Record<string, unknown>;
interface Named {
  id?: string;
  name?: string;
}

const obj = (v: unknown): D => (v && typeof v === "object" ? (v as D) : {});
const list = (v: unknown): Named[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? { name: x } : (obj(x) as Named))) : []);
const names = (v: unknown) => list(v).map((x) => x.name ?? "").filter(Boolean);
const ids = (v: unknown) => list(v).map((x) => x.id ?? "").filter(Boolean);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const quote = (items: string[]) => items.map((n) => `“${n}”`).join(", ");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Events that are bookkeeping, not part of the story. */
const SILENT = new Set(["session_created", "fixture_created", "panel_started", "panel_shark_done", "cad_values_saved", "idea_planted", "seeds_planted", "branch_pruned", "branch_restored"]);

function step(e: TankEvent): Omit<TimelineStep, "at"> | null {
  const d = obj(e.detail);
  switch (e.type) {
    case "example_loaded":
      return { kind: "brief", title: "Loaded the example brief", detail: "", ideaIds: [] };
    case "brief_confirmed":
      return { kind: "brief", title: "Confirmed the brief", detail: str(obj(d.brief).challenge), ideaIds: [] };
    case "brief_edited":
      return { kind: "brief", title: "Edited the brief", detail: "", ideaIds: [] };
    case "cards_dealt":
      return { kind: "explore", title: "Dealt four what-if cards", detail: list(d.cards).map((c) => str((c as D).title)).filter(Boolean).join(" · "), ideaIds: [] };
    case "provocation_chosen":
      return { kind: "explore", title: `Chose a what-if: ${str(d.title)}`, detail: str(d.text), ideaIds: [] };
    case "wildcard_dealt":
      return { kind: "explore", title: "Turned over the wild card", detail: names(d.personas).join(" · "), ideaIds: [] };
    case "persona_chosen":
      return e.detail ? { kind: "explore", title: `Chose a persona: ${str(d.name)}`, detail: str(d.lens), ideaIds: [] } : { kind: "explore", title: "Removed the persona", detail: "", ideaIds: [] };

    case "industries_shown": {
      const shown = names(d.industries).join(", ");
      const removed = list(d.removed);
      const kept = names(d.kept);
      const own = names(d.custom);
      if (d.reason === "add") return { kind: "industries", title: `Added an industry: ${str(obj(d.added).name)}`, detail: own.length ? "One of your own." : "", ideaIds: [] };
      if (d.reason === "remove") {
        const gone = names(removed);
        return { kind: "industries", title: `Removed an industry: ${str(obj(d.removedIndustry).name)}`, detail: [gone.length ? `Its ideas went: ${quote(gone)}.` : "", kept.length ? `Kept: ${quote(kept)}.` : ""].filter(Boolean).join(" "), ideaIds: [...ids(removed), ...ids(d.kept)] };
      }
      if (d.reason !== "shuffle") return { kind: "industries", title: own.length ? `Started with your own industries: ${own.join(", ")}` : "Picked four industries for the brief", detail: shown, ideaIds: [] };
      const parts = [`Now showing: ${shown}.`, names(d.replaced).length ? `In place of: ${names(d.replaced).join(", ")}.` : "", removed.length ? `Shuffled away: ${quote(names(removed))}.` : "", kept.length ? `Kept: ${quote(kept)}.` : ""];
      return { kind: "shuffle", title: own.length ? `Brought in your own industries: ${own.join(", ")}` : "Shuffled industries", detail: parts.filter(Boolean).join(" "), ideaIds: [...ids(removed), ...ids(d.kept)] };
    }
    case "ideas_made": {
      const made = list(d.ideas);
      const obvious = obj(d.obvious) as Named;
      const parts = [made.length ? quote(names(made)) + "." : "", obvious.name ? `Obvious answer: “${obvious.name}”.` : "", names(d.domains).length ? `Forced analogies: ${names(d.domains).join(", ")}.` : ""];
      return { kind: "ideas", title: `${plural(made.length, "idea")} for ${str(obj(d.industry).name)}`, detail: parts.filter(Boolean).join(" "), ideaIds: [...ids(made), ...(obvious.id ? [obvious.id] : [])] };
    }
    case "ideas_shuffled": {
      const made = list(d.ideas);
      const parts = [`New: ${quote(names(made))}.`, names(d.removed).length ? `Shuffled away: ${quote(names(d.removed))}.` : "", names(d.kept).length ? `Kept: ${quote(names(d.kept))}.` : ""];
      return { kind: "shuffle", title: `Shuffled ideas in ${str(obj(d.industry).name)}`, detail: parts.filter(Boolean).join(" "), ideaIds: [...ids(made), ...ids(d.removed)] };
    }
    case "open_model_set":
      return { kind: "other", title: `Chose ${str(d.label)} (in an earlier version, GLM and Kimi shared one lane)`, detail: "", ideaIds: [] };
    case "open_compared": {
      const ms = list(d.models).map((m) => {
        const o = obj(m);
        const div = typeof o.diversity === "number" ? o.diversity.toFixed(3) : "not measured";
        return `${str(o.model_id)}: ${String(o.n ?? 0)} ideas, diversity ${div}`;
      });
      return { kind: "ideas", title: "Compared GLM and Kimi on the same brief", detail: ms.join("; "), ideaIds: [] };
    }
    case "ideas_failed":
      return { kind: "problem", title: `Some ideas for ${str(obj(d.industry).name)} did not arrive`, detail: str(d.error), ideaIds: [] };
    case "idea_augmented": {
      const renamed = str(d.before) !== str(d.after);
      const parts = [d.instruction ? `Instruction: “${str(d.instruction)}”.` : "No instruction: the AI chose what to improve.", renamed ? `“${str(d.before)}” became “${str(d.after)}”.` : "", str(d.change)];
      if (d.from === "prototype" || d.from === "sharks") {
        const where = d.from === "prototype" ? "its design scores" : "the Sharks' verdicts";
        return { kind: "augment", title: `Reworked “${str(d.before)}” from ${where} (version ${String(d.version ?? "")})`, detail: [renamed ? `“${str(d.before)}” became “${str(d.after)}”.` : "", str(d.change)].filter(Boolean).join(" "), ideaIds: [str(d.id)].filter(Boolean) };
      }
      return { kind: "augment", title: `Augmented “${str(d.before)}” with AI`, detail: parts.filter(Boolean).join(" "), ideaIds: [str(d.id)].filter(Boolean) };
    }
    case "idea_shortlisted":
      return { kind: "keep", title: `Kept “${str(d.idea)}”`, detail: "", ideaIds: [str(d.id)].filter(Boolean) };
    case "idea_unshortlisted":
      return { kind: "keep", title: `Took “${str(d.idea)}” out of Kept`, detail: "", ideaIds: [str(d.id)].filter(Boolean) };

    case "ideas_generated":
      return { kind: "ideas", title: `${plural(names(d.ideas).length, "idea")} from ${str(d.provider)} (${d.set === "baseline" ? "plain prompt" : "pushed"})`, detail: quote(names(d.ideas)), ideaIds: [] };
    case "generation_failed":
      return { kind: "problem", title: `Ideas from ${str(d.provider)} did not arrive`, detail: str(d.error), ideaIds: [] };
    case "branch_grown":
      return { kind: "ideas", title: "Grew a branch in the idea tree", detail: str(d.idea) || quote(names(d.ideas)), ideaIds: [] };
    case "branch_failed":
      return { kind: "problem", title: "A branch did not grow", detail: "", ideaIds: [] };

    case "novelty_measured":
      return { kind: "novelty", title: "Measured novelty", detail: `${plural(Number(d.n) || 0, "idea")} measured against the obvious answers.`, ideaIds: [] };
    case "cad_generated":
      return { kind: "prototype", title: `Built a 3D model of “${str(d.idea)}”`, detail: d.printable === true ? "Printable." : d.printable === false ? "Not printable yet." : str(d.error), ideaIds: [str(d.idea_id)].filter(Boolean) };
    case "design_reviewed":
      return { kind: "prototype", title: `Scored the design of “${str(d.idea)}”`, detail: `Usability ${String(d.usability ?? "–")}/10, practicality ${String(d.practicality ?? "–")}/10, aesthetics ${String(d.aesthetics ?? "–")}/10${d.demo ? " (scripted estimate)" : ""}.`, ideaIds: [str(d.idea_id)].filter(Boolean) };
    case "cad_refined":
      return { kind: "prototype", title: `Refined the 3D model of “${str(d.idea)}”`, detail: str(d.message), ideaIds: [str(d.idea_id)].filter(Boolean) };

    case "panel_judged":
      return { kind: "sharks", title: "The Sharks judged your kept ideas", detail: "", ideaIds: list(d.ranking).map((r) => str((r as D).idea_id)).filter(Boolean) };
    case "panel_failed":
      return { kind: "problem", title: "The Shark panel did not finish", detail: str(d.error), ideaIds: [] };
    case "winner_crowned":
      return { kind: "plan", title: `Chose “${str(d.idea)}” as the winning concept`, detail: d.decision === "override" ? `Overruled the panel: ${str(d.reason)}` : "As the panel recommended.", ideaIds: [str(d.id)].filter(Boolean) };
    case "winner_cleared":
      return { kind: "plan", title: "Cleared the winning concept", detail: "", ideaIds: [] };
    default:
      return SILENT.has(e.type) ? null : { kind: "other", title: e.type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), detail: "", ideaIds: [] };
  }
}

/** Everything that happened in the session, oldest first, in plain English. */
export function sessionTimeline(session: Pick<TankSession, "events">): TimelineStep[] {
  return session.events
    .map((e, k) => ({ e, k }))
    .sort((a, b) => a.e.at.localeCompare(b.e.at) || a.k - b.k)
    .flatMap(({ e }) => {
      const s = step(e);
      return s ? [{ at: e.at, ...s }] : [];
    });
}
