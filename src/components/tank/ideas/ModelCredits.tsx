// "Who made these ideas": the models that actually wrote each kind of dot on the novelty map, read
// from what each idea and each direct AI chat run recorded (not from the settings), so a backup lane
// or an earlier run is named as it really happened. Shown under the map's legend.
import { askModelLabel, providerInfo, type TankSession } from "@/lib/tank/types";
import { ASK_COLOR } from "./AskPanel";

type Credit = { who: string; model: string };

const uniq = (xs: Credit[]) => xs.filter((x, k) => xs.findIndex((y) => y.who === x.who && y.model === x.model) === k);
const SCRIPTED = (m: string) => !m || m === "demo" || m === "sample";
/** The ideas prompt version used, as [major, minor]: v1.5 added the antialgorithm method, v1.6 TRIZ. */
const atLeast = (s: TankSession, minor: number) => {
  const [ma, mi] = (s.prompt_versions_used?.tank_area_ideas ?? "0.0").split(".").map(Number);
  return ma > 1 || (ma === 1 && mi >= minor);
};
const method = (s: TankSession) => (atLeast(s, 7) ? ", with the antialgorithm method, TRIZ and the Ten Types of Innovation" : atLeast(s, 6) ? ", with the antialgorithm method and TRIZ" : atLeast(s, 5) ? ", with the antialgorithm method" : "");

function Line({ mark, color, label, credits }: { mark: string; color?: string; label: React.ReactNode; credits: Credit[] }) {
  const real = credits.filter((c) => !SCRIPTED(c.model));
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span aria-hidden style={color ? { color } : undefined}>{mark}</span>
      <span className="font-medium text-foam">{label}:</span>
      {credits.length === 0 ? (
        <span>none yet</span>
      ) : real.length === 0 ? (
        <span>scripted sample answers (no model was called)</span>
      ) : (
        real.map((c) => (
          <span key={`${c.who}-${c.model}`} className="rounded-md bg-ocean px-1.5 py-0.5">
            {c.who} <span className="dt-num text-mist">{c.model}</span>
          </span>
        ))
      )}
    </li>
  );
}

export default function ModelCredits({ session }: { session: TankSession }) {
  const made = session.ideas.filter((i) => i.op === "generate");
  const engine = uniq(made.filter((i) => i.set === "platform").map((i) => ({ who: providerInfo(i.provider).label, model: i.model })));
  const obvious = uniq(made.filter((i) => i.set === "baseline").map((i) => ({ who: providerInfo(i.provider).label, model: i.model })));
  const chat = uniq((session.ask ?? []).map((r) => ({ who: askModelLabel(r.model), model: r.served_model })));
  return (
    <details className="rounded-lg border border-line px-3 text-xs text-mist-hi" open>
      <summary className="min-h-9 cursor-pointer py-2 font-medium text-foam">Who made these ideas</summary>
      <ul className="space-y-1.5 pb-3">
        <Line mark="●" label={<>Your ideas (this engine{method(session)}{session.mode === "live" && atLeast(session, 6) ? "; the more novel of two candidates kept" : ""})</>} credits={engine} />
        <Line mark="●" label="What any AI suggests (asked plainly)" credits={obvious} />
        <Line mark="◆" color={ASK_COLOR} label="Direct AI chat (asked plainly)" credits={chat} />
      </ul>
    </details>
  );
}
