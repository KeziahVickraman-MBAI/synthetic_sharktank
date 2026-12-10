"use client";
// "What you are looking at": every part of the shape program in plain words, with its size and
// what it is for. Pointing at a row (or focusing it) lights that part up on the model.
import { evalExpr, fmt } from "@/lib/tank/shape";
import type { PrintReport, ShapePart, ShapeProgram } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { PanelLabel } from "@/components/ui/panel";

// What a part is for, from the words in its name. The first match wins.
const MEANING: [RegExp, string][] = [
  [/bag clip/, "Clips onto a bag strap, so it goes to the meeting."],
  [/printed note/, "The pocket card it prints: only the instructions, doses, dates and the next step."],
  [/base seam/, "Where the two moulded halves meet: the base comes off to reach the electronics."],
  [/squeeze pad/, "Squeeze it while you say the promise; it glows until the promise is kept."],
  [/centre button/, "Press to hear the week read back."],
  [/speaker holes/, "Lets the voice out."],
  [/button, /, "Press and talk: one button for each person."],
  [/speaker base/, "Holds the speaker that tells the story."],
  [/speaker body|translator body|bridge body|puck body|display frame/, "The main body."],
  [/^bowl$/, "The bowl the keys drop into."],
  [/press plate|press button|record button|top button|story button|^button/, "Press to start or stop listening."],
  [/light ring|light strip|light window/, "Lights up, so everyone can see when it is listening or what step it is on."],
  [/microphone/, "Lets the built-in microphones hear the room."],
  [/speaker|grille|sound slots/, "Lets the voice out."],
  [/card slot|side slot/, "Where the printed card comes out."],
  [/electronics|bay|pod/, "Room for the circuit board, the AI chip and the battery."],
  [/magnet/, "Holds a magnet, so it sticks to the fridge."],
  [/charging|cable/, "For the charging cable."],
  [/screen|e-ink|touchscreen/, "Where the screen sits."],
  [/status light/, "Shows when it is recording."],
  [/bead slot/, "The track the chore beads slide along."],
  [/bead/, "A chore bead, slid along by the motor when a chore is said aloud."],
  [/name window/, "Each family member's name shows here."],
  [/peg hole/, "Where a character peg stands."],
  [/peg, /, "A story character: the AI weaves whoever stands here into the story."],
  [/pull lever/, "Pull to start the story."],
  [/hook/, "Holds the school bag."],
  [/vane/, "Turns to point at tomorrow's most important item."],
  [/screw/, "Screws it to the wall."],
  [/winding key/, "Wind it to hear one answer as a story."],
  [/lid knob|lid/, "Lift it to ask a question; the microphone is in the lid."],
  [/jar/, "The clear jar: a light drops in for each question asked."],
  [/reader/, "Reads the tags on each key ring, so it knows who is home."],
  [/pressable rim|rim/, "Press the rim to leave a message for someone."],
  [/key space/, "Where the keys land."],
  [/arch/, "The arch: the bridge sits between two people at the table."],
  [/grip/, "Grip for turning the dial."],
  [/scene window/, "Each window is a scene to talk about in Mandarin."],
  [/turning top|turning ring/, "Turns: a quarter turn reads back the week."],
  [/bearing/, "The bearing the top turns on."],
  [/knot loop|crossing loop/, "Squeeze the knot and say a promise."],
  [/bell/, "Rings softly when a promise is due."],
  [/flag/, "Pops up at the end of a well-read page."],
  [/jaw|page clip/, "Clips onto the top of the page."],
  [/back disc|back plate|base|body|housing|tower|frame|card$|recorder card|rail/, "The main body."],
];
export const meaning = (p: ShapePart) => MEANING.find(([re]) => re.test(p.name.toLowerCase()))?.[1] ?? (p.op === "add" ? "Part of the printed body." : "An opening cut into the body.");

export function sizeOf(p: ShapePart, env: Record<string, number>): string {
  const v = p.size.map((x) => {
    try {
      return Math.round(evalExpr(x, env) * 10) / 10;
    } catch {
      return NaN;
    }
  });
  if (v.some((n) => !Number.isFinite(n))) return "";
  const copies = p.repeat > 1 ? `, ${p.repeat} of them` : "";
  if (p.shape === "box") return `${fmt(v[0])} × ${fmt(v[1])} × ${fmt(v[2])} mm${copies}`;
  if (p.shape === "cylinder") return `Ø ${fmt(v[0])}${v[1] !== v[0] ? ` to ${fmt(v[1])}` : ""}, ${fmt(v[2])} mm${p.sides >= 3 ? ` (${p.sides} sides)` : ""}${copies}`;
  if (p.shape === "sphere") return `Ø ${fmt(v[0])} mm${copies}`;
  return `ring Ø ${fmt(v[0])}, ${fmt(v[1])} mm thick${copies}`;
}

export const sentence = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export default function PartsList({ program, values, report, active, onActive }: { program: ShapeProgram; values: Record<string, number>; report: PrintReport | null; active: number | null; onActive: (index: number | null) => void }) {
  const rows = program.parts.map((p, index) => ({ p, index }));
  const groups = [
    { title: "Parts", hint: "Printed solid", rows: rows.filter((r) => r.p.op === "add"), cut: false },
    { title: "Openings", hint: "Cut into the body", rows: rows.filter((r) => r.p.op === "cut"), cut: true },
  ].filter((g) => g.rows.length);
  return (
    <section aria-labelledby="parts-title" className="rounded-xl border border-line bg-navy p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <PanelLabel id="parts-title">What you are looking at</PanelLabel>
        {report && (
          <span className="dt-num text-xs text-mist">
            Overall {report.bbox_mm.map((n) => Math.round(n)).join(" × ")} mm · about {Math.round(report.est_grams)} g of PLA
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-mist">Point at a part to light it up on the model.</p>
      <div className="mt-4 grid gap-5">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="flex items-center gap-2 text-sm font-medium text-foam">
              <span aria-hidden className={cn("size-2.5 rounded-full", g.cut ? "bg-coral" : "bg-[#f59e0b]")} />
              {g.title} <span className="font-normal text-mist">· {g.hint}</span>
            </p>
            <ul className="mt-2 space-y-1">
              {g.rows.map(({ p, index }) => (
                <li key={index}>
                  <button
                    type="button"
                    aria-pressed={active === index}
                    onMouseEnter={() => onActive(index)}
                    onMouseLeave={() => onActive(null)}
                    onFocus={() => onActive(index)}
                    onBlur={() => onActive(null)}
                    className={cn("w-full rounded-lg border px-3 py-2 text-left transition-colors duration-150", active === index ? (g.cut ? "border-coral/60 bg-coral-soft" : "border-[#f59e0b]/60 bg-[#f59e0b]/10") : "border-transparent hover:bg-ocean")}
                  >
                    <span className="block text-[15px] text-foam">{sentence(p.name)}</span>
                    <span className="block text-sm text-mist">{meaning(p)}</span>
                    <span className="dt-num block text-xs text-mist">{sizeOf(p, values)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
