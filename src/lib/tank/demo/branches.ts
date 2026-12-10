// DEMO MODE answers for the Idea Tree (Stage 3b): what "iterate", "mutate" and "merge" return when
// no model is called.
// - Hand-written branches for the example run's likely seeds (Tilt Keel Pot, Barnacle Pods, Semaphore Pot,
//   Sundial Saucer, Origami Sleeve),
//   keyed by what was asked (a twist, a rule-break card, or words in the typed change), so the
//   branch always matches its label and repeated clicks give different results.
// - A procedural fallback for everything else: a plausible child built from the parent plus the
//   instruction, card or twist. Each model lane has its own way of applying a change, so different
//   lanes give different children.
// Pure: safe in the browser, on the server and in tests.
import type { z } from "zod";
import type { Twist } from "../../../../config/tank/twists";
import type { BranchIdeaOutput, Idea, ProviderId, Provocation } from "../types";

export type BranchReply = z.infer<typeof BranchIdeaOutput>;

// ---------- small text helpers (also used by the demo ideas in generate.ts) ----------

export const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
export const firstSentence = (t: string) => (tidy(t).split(/(?<=[.!?])\s+/)[0] ?? "").replace(/[.!?;:,\s]+$/, "");
/** Lower-case the first letter, unless the text starts with "I" or what looks like a proper name. */
export const lowerFirst = (t: string) => (/^[A-Z][a-z]/.test(t) && !/^(I\b|[A-Z][a-z]+ [A-Z])/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
export const upperFirst = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** The first sentence of a piece of text as a clause that can follow a colon: no capital, no full stop, not too long. */
export function clause(t: string, maxWords = 30): string {
  const words = lowerFirst(firstSentence(t)).split(" ");
  return words.length <= maxWords ? words.join(" ") : words.slice(0, maxWords).join(" ").replace(/[,;:]$/, "");
}
export const clampMm = (n: number) => Math.max(5, Math.min(2000, Math.round(n)));
const nameKey = (n: string) => n.trim().toLowerCase();
/** A name nobody in the session has yet: "Twin Keel Pot", then "Twin Keel Pot II", ... */
export function freshName(name: string, taken: readonly string[]): string {
  const has = new Set(taken.map(nameKey));
  if (!has.has(nameKey(name))) return name;
  for (const n of ["II", "III", "IV", "V", "VI", "VII", "VIII"]) if (!has.has(nameKey(`${name} ${n}`))) return `${name} ${n}`;
  return `${name} ${taken.length + 1}`;
}

// ---------- hand-written branches for the example run ----------

interface Scripted {
  reply: BranchReply;
  /** Returned for a mutation with this twist id (config/tank/twists.ts). */
  twist?: string;
  /** Returned for an iteration with this rule-break card id (demo/example.ts). */
  card?: string;
  /** Returned for a typed change that contains one of these words. */
  match?: RegExp;
}

const SCRIPTED: Record<string, Scripted[]> = {
  "tilt keel pot": [
    {
      match: /\b(two|twin|pair|double|both|second|several|multiple|three|more (herbs|plants|pots)|side by side)\b/i,
      reply: {
        name: "Twin Keel Planter",
        pitch: "Two herbs on one rocking keel: it leans towards whichever side is thirstier.",
        description: "A long round-bottomed trough holds two herbs side by side, each with its own water chamber. The trough leans towards the drier side, so one glance says which herb needs water. Watering both sets it level again.",
        materials: ["Weighted polypropylene", "Steel ballast strip", "Silicone base ring"],
        length_mm: 240, width_mm: 120, height_mm: 115,
        form: "A half-cylinder trough 240 long with radius 60 and a 3 mm wall, two water chambers of diameter 40 at the ends, and a ballast slot 200 x 20 x 10 along the keel.",
        change: "Stretched the single pot into a trough for two herbs, so the lean now compares two plants.",
      },
    },
    {
      card: "ex-environment",
      reply: {
        name: "Gimbal Herb Cradle",
        pitch: "A herb pot hung in a ring so it always stays level, however the boat or the sill moves.",
        description: "The pot hangs on two pivots inside a ring that clamps to a rail or sill edge, like a ship's compass. It stays upright when knocked, and a pointer on the ring shows the lean of the pot as it dries out.",
        materials: ["Polypropylene pot", "Glass-filled nylon ring", "Stainless pivot pins"],
        length_mm: 160, width_mm: 150, height_mm: 130,
        form: "A ring of outer diameter 150 and section 10 x 12, a pot of top diameter 110 and height 110 hung on two 6 mm pivots, and a clamp block 40 x 30 x 25.",
        change: "Took the boat deck literally: the pot now hangs in a gimbal and cannot be knocked over.",
      },
    },
    {
      card: "ex-goal",
      reply: {
        name: "Plimsoll Pot",
        pitch: "A leaning pot with a bold waterline band: when the band sits level the herb is fine, when it tilts the herb needs water today.",
        description: "A wide contrasting band runs around the hull, like the load line on a ship. Watered, the band sits level with the sill. As the herb drinks, the pot leans and the band tilts, and a second, thinner mark shows the lean that means 'water today'. The reading is a line against a line, so it works from across the kitchen and in poor light.",
        materials: ["Weighted polypropylene", "Two-shot moulded contrast band", "Steel ballast disc"],
        length_mm: 120, width_mm: 120, height_mm: 115,
        form: "A sphere-bottomed bowl of diameter 120 and height 115 with a 3 wall, a raised band 14 wide around the widest point, a second band 4 wide set at 12 degrees to it, and a ballast pocket of diameter 50.",
        change: "Changed the goal from keeping the herb alive to showing its need: a load line on the hull turns the lean into a reading.",
      },
    },
    {
      twist: "float",
      reply: {
        name: "Harbour Keel Pot",
        pitch: "A keeled herb pot that floats upright in its own dish of water and heels over when the dish runs dry.",
        description: "The pot sits in a shallow dish like a boat in a harbour. While there is water in the dish it floats level and drinks through a wick hole in the keel. When the water is nearly gone it grounds on its rounded keel and heels over, like a boat at low tide. Refill the dish and it floats upright again.",
        materials: ["Polypropylene pot with sealed air ring", "Polypropylene dish", "Cotton wick"],
        length_mm: 150, width_mm: 115, height_mm: 110,
        form: "A sphere-bottomed pot of diameter 105 and height 100 with a 2.5 wall, a sealed air ring 18 tall around the rim, and a 10 mm wick hole in the keel. An oval dish 150 x 115 x 45 with a 2.5 wall.",
        change: "A random twist said it must float: the pot now rides in a dish of water and heels over at low tide.",
      },
    },
    {
      twist: "sound",
      reply: {
        name: "Bell Keel Pot",
        pitch: "A leaning pot with a steel ball in its keel that rolls over and rings once when the herb needs water.",
        description: "The ballast is a loose steel ball in a curved track inside the keel. While the pot is nearly level the ball stays in the middle. Once the lean passes the point that means thirsty, the ball rolls to the low side, strikes a small chime bar and holds the pot firmly over. Watering shifts the balance back and the ball rolls home, ready to ring again.",
        materials: ["Weighted polypropylene", "Steel ball", "Brass chime bar"],
        length_mm: 120, width_mm: 120, height_mm: 115,
        form: "A sphere-bottomed bowl of diameter 120 and height 115 with a 3 wall. A curved ball track 70 long and 22 wide inside the keel, a steel ball of diameter 20, and a chime bar 40 x 8 x 2 at one end of the track.",
        change: "A random twist said it must make a sound: the ballast became a rolling ball that rings when the lean says thirsty.",
      },
    },
  ],
  "barnacle pods": [
    {
      twist: "sound",
      reply: {
        name: "Chime Pods",
        pitch: "Window pods that tap the glass like a soft wind chime when their soil dries out.",
        description: "Each pod hangs from its suction cup on a short arm. A dry pod is lighter and swings free, so a small bead taps the glass in any draught. A watered pod is heavy and hangs still. You hear thirst before you see it.",
        materials: ["Polypropylene dome", "Silicone suction cup", "Glass bead striker"],
        length_mm: 110, width_mm: 70, height_mm: 130,
        form: "A half-dome of diameter 110 with a 2.5 wall on a hanging arm 30 long, a suction cup of diameter 50, and a striker bead of diameter 10 on a 25 mm stem.",
        change: "A random twist asked it to make a sound: the dry pod now chimes against the glass.",
      },
    },
    {
      card: "ex-goal",
      reply: {
        name: "Tideline Pods",
        pitch: "Window pods with a backlit sight strip, so each pod's water level shows as a bright tide line from across the kitchen.",
        description: "A clear strip runs up the front of each dome and a bright bead floats behind it on the water inside. Daylight from the window passes through the clear back and lights the strip from behind, so the bead shows as a dot on a bright line. Two moulded marks read 'fine' and 'water today'. The owner stops guessing and reads the colony like a tide table.",
        materials: ["Clear polycarbonate back and sight strip", "Polypropylene dome", "Silicone suction cup", "Hollow float bead"],
        length_mm: 110, width_mm: 60, height_mm: 110,
        form: "A half-dome of diameter 110 on a flat back plate 3 thick, hollow with a 2.5 wall and an open top of diameter 70. A clear sight strip 12 wide and 70 tall in the front of the dome, a float bead of diameter 9 in a channel behind it, and a suction cup of diameter 50.",
        change: "Changed the goal from holding the herb to reporting on it: a backlit strip and a float bead show what each pod needs today.",
      },
    },
    {
      match: /\b(big|bigger|large|larger|deeper|heavy|heavier|fall|falls|falling|drop|drops|secure|safer|strong|stronger|grip|weight|basil)\b/i,
      reply: {
        name: "Ledge Pods",
        pitch: "Larger window pods that rest a foot on the window frame, so the suction cup only has to steady them.",
        description: "A full-sized herb is too heavy to trust to suction alone. Each pod now has a short foot that sits on the bottom rail of the window frame and carries the weight. The suction cup above only keeps the pod against the glass, so it cannot peel off when the soil is wet. Pods still link edge to edge along the frame.",
        materials: ["Clear polycarbonate back", "Polypropylene dome", "Silicone suction cup", "Slip-on foot pad"],
        length_mm: 140, width_mm: 75, height_mm: 150,
        form: "A half-dome of diameter 140 on a flat back plate 3 thick with a 3 wall and an open top of diameter 95. A foot 40 wide, 22 deep and 30 tall under the back plate, and a suction cup of diameter 60 near the top.",
        change: "Made the pod bigger and safer: a foot on the window frame now carries the weight and the suction cup only steadies it.",
      },
    },
    {
      match: /\b(water|watering|refill|drip|pour|self|easier|easy|chain|cascade)\b/i,
      reply: {
        name: "Cascade Pods",
        pitch: "A column of window pods you water with one pour: each fills, then spills through a spout into the pod below.",
        description: "The pods are stuck to the glass in a staggered column. A small funnel pod at the top takes the water. Each pod below has an overflow spout set at the right soil level, so it takes what it needs and passes the rest down. A clear cup at the bottom catches the surplus and shows when to stop pouring.",
        materials: ["Polypropylene domes", "Clear polycarbonate catch cup", "Silicone suction cups"],
        length_mm: 140, width_mm: 60, height_mm: 480,
        form: "Four half-domes of diameter 110 with a 2.5 wall, each with an overflow spout 10 wide set 25 below the rim, staggered 30 sideways and 120 apart. A funnel of diameter 80 at the top and a clear catch cup of diameter 70 and height 60 at the bottom, each on a suction cup of diameter 50.",
        change: "Made watering one action: overflow spouts turn the colony into a cascade that waters itself from a single pour.",
      },
    },
  ],
  "semaphore pot": [
    {
      match: /\b(over ?water\w*|too much|both|two|three|full|levels?|states?|positions?|drown\w*|flood\w*)\b/i,
      reply: {
        name: "Three-Aspect Pot",
        pitch: "A signal pot whose arm has three positions: level for thirsty, angled for fine, hanging straight down for too much water.",
        description: "Railway signals show more than stop and go, and so does this pot. The float moves the arm through three marked positions. Level means water today. Angled down means all is well. Hanging straight down means the reservoir is flooded, which kills as many herbs as thirst does. A quadrant plate behind the arm names the three states.",
        materials: ["Polypropylene pot", "Hollow float", "Pivoting signal arm", "Printed quadrant plate"],
        length_mm: 130, width_mm: 110, height_mm: 150,
        form: "A cylindrical pot of diameter 110 and height 130 with a 2.5 wall and a reservoir 45 tall in the base. A float tube of diameter 22 on one side, a signal arm 60 long, 12 wide and 3 thick on a pivot post 150 tall, and a quadrant plate of radius 45 and thickness 2 behind the arm.",
        change: "Gave the signal a third position, so the pot now warns of overwatering as well as thirst.",
      },
    },
    {
      card: "ex-constraint",
      reply: {
        name: "Signal Gantry",
        pitch: "A slim gantry across the window with hanging herb pots, each under its own signal arm, like signals over a railway line.",
        description: "A light beam spans the window recess on two sprung end pads, so the sill stays clear. Three small pots hang from it. Each has a float and a signal arm above the beam, so the row reads like a gantry of signals over the tracks: any raised arm is a pot that needs water. It needs more than two parts, which is the constraint this branch chose to drop.",
        materials: ["Polypropylene beam", "Polypropylene pots", "Hollow floats and signal arms", "Sprung end pads"],
        length_mm: 600, width_mm: 95, height_mm: 190,
        form: "A telescoping beam 30 wide and 20 tall that spans 450 to 700, with sprung end pads of diameter 40. Three hanging pots of diameter 90 and height 110 with a 2.5 wall and a reservoir 30 tall, each with a float tube of diameter 18 and a signal arm 50 long on a post 60 above the beam.",
        change: "Ignored the rule that a pot stands on the sill: the pots now hang from a gantry across the window, each under its own signal.",
      },
    },
    {
      twist: "dark",
      reply: {
        name: "Night Signal Pot",
        pitch: "A signal pot you can read in the dark: the raised arm shows as a pale bar and has a notched tip you can feel.",
        description: "The signal arm is moulded in luminous polypropylene and charges in daylight on the sill. At night a raised arm shows as a short pale bar, and a lowered one hides behind a shield on the post. The tip of the arm is notched, so a hand passed over the pot in the dark can tell its position by touch.",
        materials: ["Polypropylene pot", "Hollow float", "Luminous polypropylene arm", "Shield plate"],
        length_mm: 130, width_mm: 110, height_mm: 150,
        form: "A cylindrical pot of diameter 110 and height 130 with a 2.5 wall and a reservoir 40 tall. A float tube of diameter 22, a signal arm 60 long, 14 wide and 3 thick with a 6 mm notch at the tip, and a shield plate 30 x 70 x 2 on a pivot post 150 tall.",
        change: "A random twist said it must be readable in the dark: the arm is now luminous and can be read by touch.",
      },
    },
    {
      twist: "blindfold",
      reply: {
        name: "Snap Signal Pot",
        pitch: "A signal pot in three chunky parts that only fit one way, so a child can build it by feel.",
        description: "The pot, the float tower and the signal arm are the only parts. Each joint has a different shape, a square peg, a round peg and a slot, so nothing can go in the wrong place. The arm clicks onto its pivot with a sound you can hear. Building it is the unboxing, and a child who has built the signal understands what it is saying.",
        materials: ["Polypropylene pot", "Float tower with captive float", "Snap-on signal arm"],
        length_mm: 130, width_mm: 110, height_mm: 150,
        form: "A cylindrical pot of diameter 110 and height 130 with a 2.5 wall and a square socket 16 across. A float tower 24 square and 150 tall with a captive float and a round pivot peg of diameter 8. A signal arm 60 long, 14 wide and 4 thick with a snap ring.",
        change: "A random twist said a child must assemble it blindfolded: three parts, three different joints, one way to fit.",
      },
    },
  ],
  // With the local embedding engine the example run plants these two as seeds, so they get branches too.
  "sundial saucer": [
    {
      card: "ex-environment",
      reply: {
        name: "Compass Saucer",
        pitch: "A sundial saucer that floats in a ring of water and turns itself to face south, however the pot is moved.",
        description: "A sundial only works if it points the right way, and on a boat nothing stays pointing anywhere. The marked disc now floats in a shallow ring of water and carries a small magnet, so it swings round like a compass card and keeps its fin facing south. Back in the kitchen, that means the owner can turn or move the pot freely and the light reading stays true.",
        materials: ["Recycled polypropylene tray", "Floating polypropylene disc", "Ferrite magnet"],
        length_mm: 160, width_mm: 160, height_mm: 60,
        form: "A round tray of diameter 160 and height 22 with a 2.5 wall and a central pot seat of diameter 105. A floating ring disc of outer diameter 150, inner diameter 112 and thickness 8 with a fin 50 tall and 4 thick, three engraved arcs, and a magnet pocket 20 x 6 x 6.",
        change: "Took the boat deck literally: the dial now floats and steers itself south, so it reads true wherever the pot is put.",
      },
    },
    {
      twist: "time",
      reply: {
        name: "Hour Saucer",
        pitch: "A herb saucer whose shadow tells the time of day, with one mark for the hour to water.",
        description: "The fin and arcs that measured hours of sun now carry hour lines as well, so the saucer is a small kitchen sundial. One line is raised and coloured: the hour in the early evening when herbs take water best. Watering becomes something that happens when the shadow reaches the mark, not something to remember.",
        materials: ["Recycled polypropylene", "Two-shot moulded hour marks"],
        length_mm: 150, width_mm: 150, height_mm: 60,
        form: "A disc of diameter 150 and thickness 8 with a 4 mm raised rim and a recessed pot seat of diameter 105. A triangular fin 60 tall, 4 thick and 60 long at the south edge, nine engraved hour lines, and one raised hour line 3 wide and 2 tall.",
        change: "A random twist said it must tell the time: the arcs became hour lines, with one raised mark for the hour to water.",
      },
    },
  ],
  "origami sleeve": [
    {
      card: "ex-environment",
      reply: {
        name: "Storm Sleeve",
        pitch: "A folded sleeve whose pleated collar closes over the soil, so the herb can tip right over without spilling.",
        description: "On a boat a pot will go over sooner or later. The sleeve gains a second ring of pleats at the top that fold inward around the stem like a collar, holding soil and water in at any angle. The pleats at the base open into a wide skirt that grips the surface. On a windowsill it is the pot that survives a cat, a curtain or an elbow.",
        materials: ["Food-safe polypropylene sheet with living hinges", "Two snap rivets", "Silicone grip strip"],
        length_mm: 150, width_mm: 150, height_mm: 130,
        form: "An eight-sided pleated cup of across-flats 125 and height 130 with a 1.2 wall, tapering to 95 at the waist. An inward-folding collar of eight flaps 35 long at the rim, a pleated skirt opening to 150 across at the base, and a folded floor forming a 25 mm reservoir.",
        change: "Took the boat deck literally: a pleated collar now closes over the soil and a pleated skirt widens the base, so tipping it spills nothing.",
      },
    },
    {
      twist: "letterbox",
      reply: {
        name: "Postcard Sleeve",
        pitch: "A herb sleeve that is posted as a postcard: address on one side, fold lines on the other, stamp in the corner.",
        description: "The flat sleeve is cut to postcard size and stiffness, so it needs no envelope and no box. One face carries the address and the stamp. The other carries the printed fold lines and three pictures that show how to wrap it round a supermarket herb pot. It is a product a shop can keep in a card rack and a customer can send to a friend.",
        materials: ["Food-safe polypropylene sheet with living hinges", "One snap rivet", "Printed card band"],
        length_mm: 235, width_mm: 120, height_mm: 5,
        form: "A flat sheet 235 x 120 x 1.2 with sixteen crease lines 0.5 deep and a 6 mm rivet hole at each end. Folded, it forms an eight-sided cup of across-flats 110 and height 100 with a 20 mm reservoir.",
        change: "A random twist said it must post through a letterbox: the sleeve became its own postcard, with no packaging at all.",
      },
    },
  ],
};

const SCRIPTED_MERGES: { pair: [string, string]; reply: BranchReply }[] = [
  {
    pair: ["tilt keel pot", "semaphore pot"],
    reply: {
      name: "Signal Keel",
      pitch: "A leaning pot with a signal arm: the lean says 'soon', the raised arm says 'now'.",
      description: "Combines the rocking keel with the mechanical signal. As the water drops the pot begins to lean, and at the last quarter a float lifts a small arm to horizontal. Two stages of warning, both readable from across the room.",
      materials: ["Weighted polypropylene", "Hollow float", "Pivoting arm", "Steel ballast disc"],
      length_mm: 130, width_mm: 120, height_mm: 150,
      form: "A sphere-bottomed bowl of diameter 120 and height 115 with a 3 mm wall, a float tube of diameter 22 at one side, and an arm 55 long on a post 150 tall.",
      change: "Merged the lean of the Tilt Keel Pot with the arm of the Semaphore Pot for a two-stage signal.",
    },
  },
  {
    pair: ["tilt keel pot", "barnacle pods"],
    reply: {
      name: "Listing Pods",
      pitch: "Window pods that hang from a pivot and list to one side as they dry, like a row of boats at anchor.",
      description: "Each pod clings to the glass by one suction cup and hangs from it on a pivot. Its water chamber is set off-centre, as in the keel pot. A full pod hangs straight. As the herb drinks, the pod swings to one side, and a colony of pods shows at a glance which ones are listing. The window does the work and the sill stays empty.",
      materials: ["Clear polycarbonate back", "Polypropylene dome", "Silicone suction cup with pivot boss", "Steel ballast slug"],
      length_mm: 110, width_mm: 65, height_mm: 120,
      form: "A half-dome of diameter 110 on a flat back plate 3 thick with a 2.5 wall and an open top of diameter 70. A pivot boss of diameter 14 at the top of the back plate on a suction cup of diameter 50, an off-centre water chamber of diameter 40, and a ballast slug 30 x 12 x 8 at the lowest point.",
      change: "Merged the clinging pod with the leaning keel: each pod now hangs on a pivot and lists when it is thirsty.",
    },
  },
  {
    pair: ["barnacle pods", "semaphore pot"],
    reply: {
      name: "Flag Pods",
      pitch: "A colony of window pods, each raising a small flag against the glass when its water runs low.",
      description: "Each pod sticks to the window and carries a float inside and a small flag arm outside, flat against the glass. While there is water the flag lies along the dome. When the water runs low the float drops and the flag swings out to horizontal, dark against the daylight. One raised flag in a colony is easy to spot from across the kitchen.",
      materials: ["Clear polycarbonate back", "Polypropylene dome", "Silicone suction cup", "Hollow float and flag arm"],
      length_mm: 130, width_mm: 60, height_mm: 110,
      form: "A half-dome of diameter 110 on a flat back plate 3 thick with a 2.5 wall, an open top of diameter 70 and a reservoir 25 deep at the bottom. A float tube of diameter 16 inside, a flag arm 45 long, 14 wide and 2 thick on a pivot at the side, and a suction cup of diameter 50.",
      change: "Merged the window pod with the railway signal: every pod in the colony now raises its own flag when it is thirsty.",
    },
  },
];

// ---------- the procedural fallback ----------

/** Words in a typed change (or a card) that the fallback knows how to act on. */
const MOVES: { match: RegExp; word: string; effect: string; scale?: [number, number, number] }[] = [
  { match: /\b(two|twin|pair|double|both)\b/i, word: "Twin", effect: "is widened to hold two side by side, each with its own place", scale: [1.8, 1, 1] },
  { match: /\b(small|smaller|mini|tiny|compact|shrink)\b/i, word: "Mini", effect: "is shrunk to about two thirds of its size", scale: [0.66, 0.66, 0.66] },
  { match: /\b(big|bigger|large|larger|giant|huge)\b/i, word: "Grand", effect: "is scaled up by half, with thicker walls to match", scale: [1.5, 1.5, 1.5] },
  { match: /\b(hang|hanging|wall|mount|mounted|hook|ceiling|cling|lean)\b/i, word: "Hanging", effect: "leaves the surface it stood on and hangs from a single hook or rail" },
  { match: /\b(fold|folds|folding|flat|collapse|collapsible|pack)\b/i, word: "Folding", effect: "folds flat along moulded hinges, so it packs and ships as a sheet" },
  { match: /\b(child|children|kid|kids|toy|play|playful)\b/i, word: "Junior", effect: "is redrawn with chunky, rounded parts a child can handle safely" },
  { match: /\b(cheap|cheaper|cost|costs|budget|price|afford)\b/i, word: "Lean", effect: "is cut to fewer, thinner parts so it costs less to make", scale: [0.9, 0.9, 0.9] },
  { match: /\b(stack|stacks|modular|module|connect|link|join)\b/i, word: "Modular", effect: "gains matching tabs and slots, so several units lock together" },
  { match: /\b(colou?r|bright|visible|glance|obvious|signal|show|shows)\b/i, word: "Signal", effect: "gains one large, high-contrast part that shows its state from across the room" },
  { match: /\b(simple|simpler|simplify|fewer|single|one part)\b/i, word: "One-Piece", effect: "is reduced to a single part with nothing to assemble" },
  { match: /\b(travel|portable|carry|pocket|bag|boat|deck)\b/i, word: "Travel", effect: "is slimmed down, weighted low and given a carry loop, so it can go anywhere and stay upright", scale: [0.8, 0.8, 0.8] },
  { match: /\b(tall|taller|height|vertical|tower)\b/i, word: "Tall", effect: "grows upward instead of outward", scale: [1, 1, 1.5] },
  { match: /\b(waterproof|wet|rain|outdoor|outdoors|outside|storm|weather)\b/i, word: "Outdoor", effect: "is sealed and given drain holes, so rain and splashes do it no harm" },
  { match: /\b(sound|noise|chime|bell|hear|click)\b/i, word: "Chiming", effect: "gains a small striker, so its state can be heard as well as seen" },
  { match: /\b(time|clock|hour|hours|day|days|week)\b/i, word: "Hour", effect: "gains a part that marks the passing of time, so it shows when it was last attended to" },
];

const CARD_WORD: Record<Provocation["kind"], string> = { goal: "Repurposed", constraint: "Unbound", environment: "Rugged", borrow: "Borrowed", custom: "Rule-Break" };

/** How each model lane applies a change in demo mode. Three different habits, so three different children. */
const STYLE: Record<ProviderId, { scale: [number, number, number]; summary: string; withEffect: (effect: string) => string; plain: string; form: (dims: string) => string; name: (word: string, base: string[]) => string; lead: (parent: string) => string }> = {
  claude: {
    scale: [1.15, 1, 1],
    summary: "the whole body was rebuilt around it",
    withEffect: (e) => `Here the whole object ${e}.`,
    plain: "This version rebuilds the whole body around that change, so the difference is the first thing you notice.",
    form: (dims) => `the body re-proportioned to ${dims}`,
    name: (word, base) => `${word} ${base.slice(-2).join(" ")}`,
    lead: (p) => `The ${p}, rebuilt around one change`,
  },
  glm: {
    scale: [1, 1.15, 1],
    summary: "one separate part was added to do it",
    withEffect: (e) => `Here it ${e}, by way of one separate part added to the original body.`,
    plain: "This version keeps the original body and adds one separate part that does the new job, so it can be fitted or left off.",
    form: (dims) => `a separate snap-on part 40 x 30 x 12 added at one side, overall ${dims}`,
    name: (word, base) => `${word} ${base.slice(-1)[0]} Add-On`,
    lead: (p) => `The ${p} with one added part for one change`,
  },
  kimi: {
    scale: [0.92, 0.92, 0.92],
    summary: "one part was changed and the rest kept",
    withEffect: (e) => `Here it ${e}, with the smallest change to the original that will do it.`,
    plain: "This version changes one part only and drops whatever the change made unnecessary, so it stays cheap to make.",
    form: (dims) => `one part altered and the wall kept at its original thickness, overall ${dims}`,
    name: (word, base) => `Simple ${word} ${base.slice(-1)[0]}`,
    lead: (p) => `A simpler ${p} with one change`,
  },
};

export interface BranchAsk {
  op: "iterate" | "mutate";
  parent: Idea;
  instruction: string | null; // the human's typed change (iterate)
  card: Provocation | null; // the rule-break card (iterate)
  twist: Twist | null; // the wild twist (mutate)
  /** Names of every idea already in the session, so a new branch never reuses one. */
  taken: readonly string[];
}

function proceduralBranch(ask: BranchAsk, provider: ProviderId, taken: readonly string[]): BranchReply {
  const { parent, instruction, card, twist } = ask;
  const style = STYLE[provider];
  const asked = instruction ?? ""; // a card is applied as written; only typed words steer the fallback
  const move = twist ? null : (MOVES.find((m) => m.match.test(asked)) ?? null);
  const effect = twist?.demo.effect ?? move?.effect ?? null;
  const word = twist?.demo.word ?? move?.word ?? (card ? CARD_WORD[card.kind] : "Reworked");
  const factor: [number, number, number] = twist?.demo.scale ? [twist.demo.scale, twist.demo.scale, twist.demo.scale] : (move?.scale ?? [1, 1, 1]);
  const d = parent.dimensions;
  const [l, w, h] = [d.length_mm * factor[0] * style.scale[0], d.width_mm * factor[1] * style.scale[1], d.height_mm * factor[2] * style.scale[2]].map(clampMm);
  const dims = `${l} x ${w} x ${h}`;

  const source = twist
    ? `The change is a random wild twist: ${clause(twist.text)}.`
    : card
      ? `The change comes from the rule-break card "${card.title}": ${clause(card.text)}.${instruction ? ` The person growing this branch added: ${clause(instruction)}.` : ""}`
      : `The change asked for by the person growing this branch: ${clause(instruction ?? "")}.`;
  const what = effect ? `it ${effect}` : clause(instruction ?? card?.text ?? "");
  const because = twist ? `A random twist ("${firstSentence(twist.text)}") was taken literally` : card ? `Applied the rule-break card "${card.title}"` : `Followed the human edit, "${clause(instruction ?? "", 14)}"`;

  return {
    name: freshName(style.name(word, parent.name.split(/\s+/)), [...taken, parent.name]),
    pitch: `${style.lead(parent.name)}: ${what}.`,
    description: [`It starts from the ${parent.name}: ${lowerFirst(firstSentence(parent.pitch))}.`, source, effect ? style.withEffect(effect) : style.plain, `It now measures about ${l} × ${w} × ${h} mm and keeps the materials of the original.`].join(" "),
    materials: parent.materials.slice(0, 5),
    length_mm: l,
    width_mm: w,
    height_mm: h,
    form: `${parent.form.replace(/\s*Changed for this branch:.*$/, "")} Changed for this branch: ${style.form(dims)}.`,
    change: effect ? `${because} (${style.summary}): it ${effect}.` : `${because}: ${style.summary}.`,
  };
}

const scriptedFor = (ask: BranchAsk): Scripted[] =>
  (SCRIPTED[nameKey(ask.parent.name)] ?? []).filter((s) => {
    if (ask.taken.some((n) => nameKey(n) === nameKey(s.reply.name))) return false; // already grown: a repeated click gets something new
    if (ask.op === "mutate") return !!s.twist && s.twist === ask.twist?.id;
    return (!!s.card && s.card === ask.card?.id) || (!!s.match && !!ask.instruction && s.match.test(ask.instruction));
  });

/** Twist ids that have a hand-written branch for this parent which has not been grown yet. */
export const scriptedTwistIds = (parent: Idea, taken: readonly string[]): string[] =>
  (SCRIPTED[nameKey(parent.name)] ?? []).filter((s) => s.twist && !taken.some((n) => nameKey(n) === nameKey(s.reply.name))).map((s) => s.twist as string);

/** One demo branch per model lane. A hand-written branch goes to the first lane that can take it; the rest are built from the parent and the change. */
export function demoBranches(ask: BranchAsk, providers: readonly ProviderId[]): Partial<Record<ProviderId, BranchReply>> {
  const scripted = scriptedFor(ask);
  const out: Partial<Record<ProviderId, BranchReply>> = {};
  const taken = [...ask.taken];
  providers.forEach((provider, k) => {
    const reply = scripted[k]?.reply ?? proceduralBranch(ask, provider, taken);
    taken.push(reply.name);
    out[provider] = reply;
  });
  return out;
}

const HYBRID: Record<ProviderId, (a: string[], b: string[]) => string> = {
  claude: (a, b) => `${a[0]} ${b[b.length - 1]}`,
  glm: (a, b) => `${b[0]} ${a[a.length - 1]}`,
  kimi: (a, b) => `${a[a.length - 1]} ${b[b.length - 1]} Hybrid`,
};

/** The demo answer for a merge: a hand-written hybrid for two of the example seeds, otherwise one built from the two parents. */
export function demoMerge(a: Idea, b: Idea, note: string | null, provider: ProviderId, taken: readonly string[]): BranchReply {
  const key = [nameKey(a.name), nameKey(b.name)];
  const scripted = SCRIPTED_MERGES.find((m) => m.pair.every((n) => key.includes(n)) && !taken.some((n) => nameKey(n) === nameKey(m.reply.name)));
  if (scripted) return scripted.reply;
  // A repeated merge of the same pair swaps which parent gives the body and which gives the working part.
  const [body, part] = taken.some((n) => nameKey(n) === nameKey(HYBRID[provider](a.name.split(/\s+/), b.name.split(/\s+/)))) ? [b, a] : [a, b];
  const l = clampMm(Math.max(body.dimensions.length_mm, part.dimensions.length_mm * 0.8));
  const w = clampMm(body.dimensions.width_mm);
  const h = clampMm(Math.max(body.dimensions.height_mm, part.dimensions.height_mm * 0.8));
  return {
    name: freshName(HYBRID[provider](body.name.split(/\s+/), part.name.split(/\s+/)), [...taken, a.name, b.name]),
    pitch: `One object with the body of the ${body.name} and the working part of the ${part.name}.`,
    description: [
      `It keeps the strongest part of each parent in a single body.`,
      `From the ${body.name} it keeps the overall form: ${lowerFirst(firstSentence(body.pitch))}.`,
      `From the ${part.name} it keeps the mechanism: ${lowerFirst(firstSentence(part.pitch))}.`,
      `The mechanism is built into the body where there was spare room, so the hybrid has fewer parts than the two parents put together.`,
      note ? `The note for this merge was: ${clause(note)}.` : "",
    ].filter(Boolean).join(" "),
    materials: [...new Set([...body.materials, ...part.materials])].slice(0, 5),
    length_mm: l,
    width_mm: w,
    height_mm: h,
    form: `Body, from the ${body.name}: ${firstSentence(body.form)}. Working part, from the ${part.name}: ${firstSentence(part.form)}. The two share one wall and are made as one part, overall ${l} x ${w} x ${h}.`,
    change: `Merged the ${a.name} with the ${b.name}: kept the body of the ${body.name} and the mechanism of the ${part.name}, and dropped what the two had in common.`,
  };
}
