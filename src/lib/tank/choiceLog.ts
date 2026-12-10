// "Your choices" on the Ideas screen: what the owner picked along the way, read from the session
// log (session.events), with what can still be undone: ideas that left the board can be restored
// (from session.ideas_archive) and an augmented idea can go back to the version before. Pure:
// safe on the server, in the browser and in tests. It never calls a model.
import { industryOf } from "./ideaBoard";
import type { Brief, Persona, Provocation, TankSession } from "./types";

type Named = { id: string; name: string };

/** One idea a step took off the board: "saved" can be restored, "back" is on the board again, "lost" left before ideas were saved. */
export interface StepIdea extends Named {
  state: "saved" | "back" | "lost";
}
/** The ideas one industry lost in a step. `offBoard`: restoring them brings the industry back too. */
export interface RestoreGroup {
  industry: Named | null;
  offBoard: boolean;
  ideas: StepIdea[];
}
export interface ChoiceStep {
  key: string;
  /** The log event this step comes from, e.g. "idea_unshortlisted". */
  type: string;
  at: string;
  /** Where the choice was made. */
  where: "Brief" | "Explore" | "Ideas" | "Prototype" | "Sharks";
  title: string;
  detail: string | null;
  /** What the owner typed for this step (an augment instruction, their own industries). */
  said: string | null;
  /** Ideas this step took off the board, by industry. */
  restore: RestoreGroup[];
  /** The idea the step was about, as it is now. */
  idea: (Named & { onBoard: boolean; kept: boolean }) | null;
  /** The version this step replaced, while it is still saved: "Go back" returns the idea to it. */
  goBack: { ideaId: string; replacedAt: string; name: string } | null;
}

const list = (names: string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const named = (v: unknown): Named | null => (v && typeof v === "object" && typeof (v as Named).name === "string" ? { id: String((v as Named).id ?? ""), name: (v as Named).name } : null);
const nameList = (v: unknown): Named[] => (Array.isArray(v) ? v.map(named).filter((x): x is Named => !!x) : []);

export function choiceSteps(s: TankSession): ChoiceStep[] {
  const onBoard = new Set(s.ideas.map((i) => i.id));
  const saved = new Set((s.ideas_archive ?? []).map((a) => a.idea.id));
  const shown = new Set(s.industries ?? []);
  const industry = (id: string | null | undefined): Named | null => {
    if (!id) return null;
    return { id, name: industryOf(s, id)?.name ?? id };
  };
  const stepIdea = (x: Named): StepIdea => ({ ...x, state: onBoard.has(x.id) ? "back" : saved.has(x.id) ? "saved" : "lost" });
  /** Group ideas (each with an industry id) by industry, keeping the order they came in. */
  const groups = (ideas: (Named & { industry?: string | null })[], fallback: Named | null = null): RestoreGroup[] => {
    const out: RestoreGroup[] = [];
    for (const x of ideas) {
      const ind = industry(x.industry) ?? fallback;
      let g = out.find((o) => o.industry?.id === ind?.id);
      if (!g) out.push((g = { industry: ind, offBoard: !!ind && !shown.has(ind.id), ideas: [] }));
      g.ideas.push(stepIdea({ id: x.id, name: x.name }));
    }
    return out;
  };
  const ideaNow = (id: string, name: string) => {
    const idea = s.ideas.find((i) => i.id === id);
    return { id, name: idea?.name ?? name, onBoard: !!idea, kept: !!idea?.shortlisted };
  };
  const versionAt = (ideaId: string, at: string) => s.ideas.find((i) => i.id === ideaId)?.earlier?.find((v) => v.replaced_at === at) ?? null;

  const steps: ChoiceStep[] = [];
  s.events.forEach((e, k) => {
    const d = (e.detail ?? {}) as Record<string, unknown>;
    const base = { key: `${k}:${e.type}`, type: e.type, at: e.at, detail: null, said: null, restore: [], idea: null, goBack: null };
    switch (e.type) {
      case "brief_confirmed": {
        const brief = d.brief as Partial<Brief> | undefined;
        steps.push({ ...base, where: "Brief", title: "Confirmed the brief", detail: brief?.challenge ?? null });
        break;
      }
      case "provocation_chosen": {
        const card = d as Partial<Provocation>;
        steps.push({ ...base, where: "Explore", title: `Picked the what-if “${card.title ?? "a what-if"}”`, detail: card.text ?? null, said: card.source === "user" ? (card.text ?? null) : null });
        break;
      }
      case "persona_chosen": {
        const p = d as Partial<Persona>;
        if (p.name) steps.push({ ...base, where: "Explore", title: `Added the wild card: ${p.name}`, detail: p.lens ?? null });
        break;
      }
      case "open_model_set":
        steps.push({ ...base, where: "Ideas", title: `Chose ${String(d.label ?? d.model ?? "a model")} (in an earlier version, GLM and Kimi shared one lane)` });
        break;
      case "industries_shown": {
        const now = nameList(d.industries).map((x) => x.name);
        const custom = nameList(d.custom).map((x) => x.name);
        const said = custom.length ? `Your own industries: ${list(custom)}` : null;
        const removed = (Array.isArray(d.removed) ? d.removed : []) as (Named & { industry?: string })[];
        if (d.reason === "start") steps.push({ ...base, where: "Ideas", title: "Showed the first industries", detail: `${list(now)}.`, said });
        else if (d.reason === "add") steps.push({ ...base, where: "Ideas", title: `Added ${named(d.added)?.name ?? "an industry"}`, said });
        else if (d.reason === "remove") {
          const was = named(d.removedIndustry);
          steps.push({ ...base, where: "Ideas", title: `Removed ${was?.name ?? "an industry"}`, detail: removed.length ? `${removed.length} ${removed.length === 1 ? "idea" : "ideas"} left the board.` : null, restore: groups(removed, was) });
        } else {
          const out = nameList(d.replaced).map((x) => x.name);
          steps.push({ ...base, where: "Ideas", title: said ? "Used your own industries" : "Shuffled the industries", detail: `${list(now)} in place of ${list(out)}.`, said, restore: groups(removed) });
        }
        break;
      }
      case "ideas_shuffled": {
        const ind = named(d.industry);
        const fresh = nameList(d.ideas).map((x) => x.name);
        steps.push({ ...base, where: "Ideas", title: `Shuffled the ideas in ${ind?.name ?? "an industry"}`, detail: fresh.length ? `New: ${list(fresh)}.` : null, restore: groups(nameList(d.removed), ind) });
        break;
      }
      case "idea_shortlisted":
      case "idea_unshortlisted": {
        const idea = ideaNow(String(d.id ?? ""), String(d.idea ?? "an idea"));
        steps.push({ ...base, where: "Ideas", title: e.type === "idea_shortlisted" ? `Kept ${String(d.idea ?? idea.name)}` : `Took ${String(d.idea ?? idea.name)} out of Kept`, idea });
        break;
      }
      case "idea_augmented": {
        const id = String(d.id ?? "");
        const from = d.from === "prototype" ? "Prototype" : d.from === "sharks" ? "Sharks" : "Ideas";
        const before = String(d.before ?? "the idea");
        const after = String(d.after ?? before);
        const v = versionAt(id, e.at);
        steps.push({
          ...base,
          where: from,
          title: from === "Ideas" ? `Augmented ${before}${after !== before ? ` into ${after}` : ""}` : `Reworked ${before}${after !== before ? ` into ${after}` : ""} from ${from}`,
          detail: typeof d.change === "string" ? d.change : null,
          said: typeof d.instruction === "string" && d.instruction ? d.instruction : null,
          idea: ideaNow(id, after),
          goBack: v ? { ideaId: id, replacedAt: e.at, name: v.name } : null,
        });
        break;
      }
      case "idea_reverted": {
        const id = String(d.id ?? "");
        const v = versionAt(id, e.at);
        steps.push({ ...base, where: "Ideas", title: `Went back to ${String(d.to ?? "an earlier version")}`, detail: `${String(d.from ?? "The newer version")} is saved as an earlier version.`, idea: ideaNow(id, String(d.to ?? "")), goBack: v ? { ideaId: id, replacedAt: e.at, name: v.name } : null });
        break;
      }
      case "ideas_restored": {
        const back = nameList(d.ideas).map((x) => x.name);
        const ind = nameList(d.industries_back).map((x) => x.name);
        const room = (Array.isArray(d.made_room) ? d.made_room : []) as (Named & { industry?: string })[];
        const parts = [ind.length ? `${list(ind)} came back to the board.` : "", room.length ? `${list(room.map((x) => x.name))} made room.` : ""].filter(Boolean);
        steps.push({ ...base, where: "Ideas", title: `Restored ${list(back)}`, detail: parts.join(" ") || null, restore: groups(room) });
        break;
      }
    }
  });
  return steps;
}

/** The ids "Restore" sends for a group: its ideas that are still saved. */
export const restorableIds = (g: RestoreGroup) => g.ideas.filter((x) => x.state === "saved").map((x) => x.id);
