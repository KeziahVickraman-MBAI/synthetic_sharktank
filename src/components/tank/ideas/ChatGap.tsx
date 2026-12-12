// "Your ideas vs AI chat" in two numbers (src/lib/tank/novelty.ts compareWithChat):
//   1. how far each idea is from the NEAREST AI chat answer, against how far chat answers are from each other
//   2. how varied your ideas are among themselves, against how varied the chat answers are
// Distances are cosine distances shown x100 (0 = the same meaning). A ratio near 1 means "no real difference".
import type { ChatComparison } from "@/lib/tank/types";
import { ASK_COLOR } from "./AskPanel";

const pts = (d: number) => Math.round(d * 100);

/** A ratio in words. Within 15% either way counts as the same, because a handful of ideas is a small sample. */
function verdict(ratio: number, more: string, same: string, less: string) {
  if (ratio >= 1.15) return { text: more, tone: "text-strong" };
  if (ratio <= 0.85) return { text: less, tone: "text-weak" };
  return { text: same, tone: "text-mist-hi" };
}

function Row({ title, ours, theirs, note }: { title: string; ours: number; theirs: number; note: { text: string; tone: string } }) {
  const max = Math.max(ours, theirs, 0.0001);
  const bar = (v: number, color: string, label: string) => (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-mist">{label}</span>
      <span className="h-2 rounded-full" style={{ width: `${Math.max(4, (v / max) * 100)}%`, maxWidth: "calc(100% - 7rem)", background: color }} />
      <span className="dt-num text-xs text-mist-hi">{pts(v)}</span>
    </div>
  );
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-medium text-foam">{title}</h3>
      {bar(ours, "var(--color-cyan)", "Your ideas")}
      {bar(theirs, ASK_COLOR, "AI chat")}
      <p className={`text-sm ${note.tone}`}>{note.text}</p>
    </div>
  );
}

export default function ChatGap({ vs, plainInBaseline }: { vs: ChatComparison; plainInBaseline: number }) {
  const gap = vs.chat_to_chat != null && vs.chat_to_chat > 0 ? vs.ideas_to_chat / vs.chat_to_chat : null;
  const variety = vs.spread_ideas != null && vs.spread_chat != null && vs.spread_chat > 0 ? vs.spread_ideas / vs.spread_chat : null;
  if (gap == null && variety == null) return null;
  return (
    <section aria-labelledby="chat-gap-title" className="space-y-4 rounded-lg border border-line bg-abyss p-4">
      <div className="space-y-1">
        <h3 id="chat-gap-title" className="text-sm font-semibold text-foam">
          Against the AI chat directly
        </h3>
        <p className="text-xs text-mist">
          {vs.n_ideas} of your ideas against {vs.n_chat} AI chat answers. Distance in meaning, 0 = the same idea.
          {plainInBaseline > 0 ? ` The baseline on the chart includes ${plainInBaseline} answers a plain chat gave to your brief.` : ""}
        </p>
      </div>
      <div className="workspace-stack grid gap-5 sm:grid-cols-2">
        {gap != null && (
          <Row
            title="Distance to the nearest chat answer"
            ours={vs.ideas_to_chat}
            theirs={vs.chat_to_chat!}
            note={verdict(
              gap,
              `Your ideas are ${gap.toFixed(1)}× as far from the nearest chat answer as chat answers are from each other.`,
              "Your ideas are about as close to a chat answer as chat answers are to each other: not clearly different.",
              "Your ideas sit closer to a chat answer than chat answers sit to each other.",
            )}
          />
        )}
        {variety != null && (
          <Row
            title="How varied each set is"
            ours={vs.spread_ideas!}
            theirs={vs.spread_chat!}
            note={verdict(
              variety,
              `Your ideas are ${variety.toFixed(1)}× as varied as the chat answers.`,
              "Your ideas are about as varied as the chat answers.",
              "Your ideas are less varied than the chat answers.",
            )}
          />
        )}
      </div>
    </section>
  );
}
