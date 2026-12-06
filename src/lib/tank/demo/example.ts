// The scripted example: what DEMO MODE returns for the example brief (herbs on a kitchen windowsill).
// Hand-written so the demo shows the real pattern the platform is about:
// - BASELINE: asked plainly, all three lanes land on near-identical "self-watering pot" ideas.
// - PLATFORM: with a provocation, a persona and a forced distant analogy, the ideas spread out.
// Pure data: safe in the browser and on the server.
import type { z } from "zod";
import type { BaselineIdeaOutput, Persona, PlatformIdeaOutput, ProviderId, Provocation } from "../types";

type BaselineIdea = z.infer<typeof BaselineIdeaOutput>;
type PlatformIdea = z.infer<typeof PlatformIdeaOutput>;

/** The four rule-break cards dealt for the example brief (one of each kind). */
export const EXAMPLE_CARDS: Provocation[] = [
  { id: "ex-goal", kind: "goal", title: "Change the goal", text: "Stop trying to keep the herb alive for longer. Make it obvious, at a glance from across the kitchen, exactly what it needs today.", source: "deck" },
  { id: "ex-constraint", kind: "constraint", title: "Ignore a usual constraint", text: "A pot does not have to stand on the sill. Let it hang, cling, lean or float instead.", source: "deck" },
  { id: "ex-environment", kind: "environment", title: "Use it somewhere absurd", text: "Design it for the deck of a small boat in rough weather, then bring what survives back to the kitchen.", source: "deck" },
  { id: "ex-borrow", kind: "borrow", title: "Borrow from an unrelated field", text: "Steal the working principle of an instrument that tells the time or the weather without electricity.", source: "deck" },
];

/** The wild-card personas for the example brief. */
export const EXAMPLE_PERSONAS: Persona[] = [
  { id: "ex-keeper", name: "A lighthouse keeper in 1890", world: "A rock lighthouse, alone for weeks", lens: "Everything must run unattended for a week, be readable from across a dark room, and survive salt, storms and clumsy hands.", source: "deck" },
  { id: "ex-engineer", name: "A Star Trek engineer", world: "The engine room of a starship", lens: "Treats the plant as crew: its status should be diagnosable at a glance, every part swappable, and nothing should fail silently.", source: "deck" },
  { id: "ex-toymaker", name: "A 1920s toymaker", world: "A tin-toy workshop before plastic", lens: "The mechanism should be visible and delightful. A child should understand how it works just by watching it move.", source: "deck" },
];

export const EXAMPLE_BASELINE: Record<ProviderId, BaselineIdea[]> = {
  claude: [
    {
      name: "SillGrow Self-Watering Pot",
      pitch: "A self-watering herb pot with a hidden reservoir that keeps the soil moist for up to two weeks.",
      description:
        "An inner pot holds the herb and sits above a water reservoir in the outer pot. A cotton wick draws water up into the soil as the plant needs it. A small window on the side shows the water level, so the owner knows when to refill.",
      materials: ["Recycled polypropylene", "Cotton wick"],
      length_mm: 110,
      width_mm: 110,
      height_mm: 130,
      form: "Two nested cylinders. Outer reservoir: diameter 110, height 130, wall 2. Inner tapered pot: top diameter 100, depth 85, hanging on the outer rim. One 12 mm wick hole in the floor of the inner pot.",
    },
    {
      name: "HerbStack Trio",
      pitch: "Three stackable self-watering herb pots that share one water reservoir.",
      description:
        "Three herb pots stack in a staggered column to save sill space. Water poured into the top pot drains through each level into a reservoir at the base, and wicks keep every pot moist. Each pot lifts out for harvesting.",
      materials: ["Polypropylene", "Cotton wicks"],
      length_mm: 120,
      width_mm: 120,
      height_mm: 300,
      form: "Three identical tapered pots (top diameter 120, height 90) stacked with a 30 mm offset, on a cylindrical base reservoir (diameter 120, height 40). Drain holes of 6 mm in each floor.",
    },
    {
      name: "DripGuard Herb Tray",
      pitch: "A slim windowsill tray with a built-in reservoir that waters three herb pots from below.",
      description:
        "A long, narrow tray fits a 12 cm sill and holds three standard supermarket herb pots. The tray has a water reservoir under a raised grid, so the pots take up water from below and never drip onto the sill.",
      materials: ["ABS plastic", "Stainless steel grid"],
      length_mm: 360,
      width_mm: 115,
      height_mm: 45,
      form: "A rounded rectangular tray 360 x 115 x 45 with a 2.5 mm wall, and a raised internal grid 15 mm above the floor. Three shallow circular seats of diameter 100 for the pots.",
    },
  ],
  gpt: [
    {
      name: "AquaWick Herb Planter",
      pitch: "A self-watering planter that uses a wick to keep herbs hydrated for weeks.",
      description:
        "The planter has a water reservoir at the bottom and a wick that pulls water into the soil. It keeps herbs watered for up to three weeks, which is ideal for busy people who forget to water. A water-level indicator shows when it is time to refill.",
      materials: ["BPA-free plastic", "Cotton wick"],
      length_mm: 115,
      width_mm: 115,
      height_mm: 125,
      form: "A cylindrical outer pot (diameter 115, height 125, wall 2) with an inner planting basket (diameter 105, depth 80) and a wick tube of diameter 14 through the basket floor.",
    },
    {
      name: "Windowsill Herb Garden Kit",
      pitch: "A three-pot herb garden with a drip tray sized for narrow windowsills.",
      description:
        "A set of three compact herb pots on a matching drip tray that fits narrow sills. Each pot has drainage holes, and the tray catches extra water so the sill stays dry. It is a simple, attractive way to grow basil, mint and parsley indoors.",
      materials: ["Polypropylene", "Bamboo tray"],
      length_mm: 340,
      width_mm: 110,
      height_mm: 110,
      form: "Three tapered round pots (top diameter 100, height 100) in a row on a rectangular tray 340 x 110 x 15 with a 5 mm lip.",
    },
    {
      name: "EasyHerb Reservoir Pot",
      pitch: "A herb pot with a water reservoir and a float indicator that shows when to refill.",
      description:
        "A two-part pot with a reservoir that holds a week of water. A small float rises and falls with the water level so the owner can see when to refill. It prevents both overwatering and underwatering.",
      materials: ["Recycled plastic", "Polystyrene float"],
      length_mm: 110,
      width_mm: 110,
      height_mm: 135,
      form: "An outer cylinder (diameter 110, height 135, wall 2) holding an inner pot (diameter 100, depth 90), with a vertical float tube of diameter 12 at one side.",
    },
  ],
  open: [
    {
      name: "Self-Watering Herb Pot",
      pitch: "A simple self-watering pot for kitchen herbs.",
      description:
        "The pot has a water tank at the bottom. A wick brings water to the plant roots, so the herbs stay watered for many days. It is easy to use and good for people who forget to water their plants.",
      materials: ["Plastic", "Cotton rope"],
      length_mm: 110,
      width_mm: 110,
      height_mm: 120,
      form: "A round pot of diameter 110 and height 120 with a water tank 40 mm tall in the bottom and an inner pot of diameter 100.",
    },
    {
      name: "3-in-1 Herb Planter Box",
      pitch: "A rectangular planter box with three sections and a water tray.",
      description:
        "A long planter box with three sections for three different herbs. It has drainage holes and a tray underneath to catch water. It fits on a windowsill and keeps the herbs organised.",
      materials: ["Plastic", "Drip tray"],
      length_mm: 350,
      width_mm: 115,
      height_mm: 110,
      form: "A rectangular box 350 x 115 x 110 with a 2 mm wall and two internal dividers, sitting on a tray 360 x 120 x 12.",
    },
    {
      name: "Herb Keeper with Water Gauge",
      pitch: "A herb pot with a clear water gauge so you never overwater.",
      description:
        "A herb pot with a transparent gauge on the side that shows how much water is in the reservoir. The owner fills it until the gauge shows full. It helps to stop overwatering and keeps herbs fresh for longer.",
      materials: ["Plastic", "Clear acrylic gauge"],
      length_mm: 112,
      width_mm: 112,
      height_mm: 128,
      form: "A cylinder of diameter 112 and height 128 with a reservoir 35 mm tall in the base and a clear vertical gauge strip 10 mm wide.",
    },
  ],
};

export const EXAMPLE_PLATFORM: Record<ProviderId, PlatformIdea[]> = {
  claude: [
    {
      name: "Tilt Keel Pot",
      pitch: "A round-bottomed herb pot that leans over when it is thirsty and stands back up when you water it.",
      description:
        "The pot has a weighted, rounded keel and a water chamber set off-centre. As the herb drinks, the balance shifts and the whole pot slowly leans, like a boat with an empty tank. Water it and it rights itself. The lean is the signal: readable from across the kitchen, with no electronics and nothing to refill but water.",
      materials: ["Glazed stoneware or weighted polypropylene", "Steel ballast disc", "Silicone base ring"],
      length_mm: 120,
      width_mm: 120,
      height_mm: 115,
      form: "A sphere-bottomed bowl: outer sphere diameter 120 cut flat at the top, rim at height 115, wall 3. An off-centre water chamber of diameter 45 on one side. A ballast pocket of diameter 50 and depth 12 in the keel. A flat of 30 mm under the keel so it rests.",
      analogy: "Borrowed from self-righting buoys and a ship's keel: the position of the weight, not a sensor, tells you the state of the vessel.",
    },
    {
      name: "Rain Chain Tower",
      pitch: "A hanging chain of small cups: pour water in the top and it steps down, watering each herb on its way.",
      description:
        "Five shallow cups hang one above another from a single hook on the window frame, so the sill stays empty. Each cup holds one herb plug. Water poured into the top cup overflows through a spout into the next, like a temple rain chain, and the last cup catches the surplus. Watering takes one pour and is satisfying to watch.",
      materials: ["Polypropylene cups", "Stainless steel links", "One window-frame hook"],
      length_mm: 90,
      width_mm: 90,
      height_mm: 600,
      form: "Five identical cups, each a tapered cylinder: top diameter 90, bottom diameter 60, height 70, wall 2, with a 10 mm spout notch in the rim and a 6 mm hanging hole each side. Links of 40 mm between cups.",
      analogy: "Borrowed from Japanese rain chains (kusari-doi), which guide roof water down a chain of cups instead of hiding it in a pipe.",
    },
    {
      name: "Sundial Saucer",
      pitch: "A saucer with a fin that shows, by its shadow, whether this spot gets enough sun for the herb sitting on it.",
      description:
        "Most herbs die of the wrong light, not the wrong water. The saucer has a raised fin and engraved arcs. Over one day the fin's shadow sweeps the arcs and shows how many hours of direct sun the spot gets, with zones marked for basil, mint and parsley. It tells the owner where to put the pot and when to turn it.",
      materials: ["Recycled polypropylene", "Engraved or two-shot moulded markings"],
      length_mm: 150,
      width_mm: 150,
      height_mm: 55,
      form: "A disc of diameter 150 and thickness 8 with a 4 mm raised rim and a recessed pot seat of diameter 105. A triangular fin 55 tall, 4 thick and 60 long stands at the south edge. Three engraved arcs at radii 40, 55 and 68.",
      analogy: "Borrowed from sundials: a fixed fin and a marked surface turn sunlight itself into a readable measurement.",
    },
  ],
  gpt: [
    {
      name: "Barnacle Pods",
      pitch: "Small herb pods that cling to the window glass itself, leaving the sill completely free.",
      description:
        "Each pod is a half-dome that sticks to the glass with a lever suction cup, like a barnacle on a rock. The flat back is clear, so roots and moisture are visible against the light. Pods link edge to edge to form a colony, and a drip lip on each one feeds the pod below.",
      materials: ["Clear polycarbonate back", "Polypropylene dome", "Silicone suction cup"],
      length_mm: 110,
      width_mm: 60,
      height_mm: 110,
      form: "A half-dome: sphere of diameter 110 cut in half by a flat back plate 3 thick, hollow with a 2.5 wall and an open top of diameter 70. A suction cup of diameter 50 on the back plate. A 12 mm drip lip at the lowest point.",
      analogy: "Borrowed from barnacles in tide pools: they survive by clinging to a vertical surface nobody else is using, and by living in colonies.",
    },
    {
      name: "Herb Abacus",
      pitch: "A rail of sliding herb pots that works like an abacus: where a pot sits tells you when it was last watered.",
      description:
        "Three small pots ride on a rail the length of the sill. Each time you water a pot you slide it to the left end. Every morning you nudge all pots one notch to the right. A pot that has reached the right end is overdue. Memory lives in the position of the object, so there is nothing to check and nothing to charge.",
      materials: ["Extruded aluminium or printed rail", "Polypropylene pots with a slide foot"],
      length_mm: 400,
      width_mm: 100,
      height_mm: 110,
      form: "A rail 400 long, 30 wide and 12 tall with seven notches at 50 mm spacing. Three round pots (diameter 90, height 95, wall 2) each with a foot 28 wide that slides in the rail.",
      analogy: "Borrowed from the abacus: the position of a bead on a rail stores a number without ink, power or memory.",
    },
    {
      name: "Sun Sail Pot",
      pitch: "A herb pot with a small sail you trim to shade the plant from harsh afternoon sun or bounce light onto it.",
      description:
        "A curved, pale sail stands on a mast at the edge of the pot and swivels through a full turn. In harsh afternoon sun the owner turns it to cast shade. On dull days the pale inside face bounces light back onto the leaves. One simple moving part deals with the light problem that kills herbs on west-facing sills.",
      materials: ["Polypropylene pot", "Matt white polypropylene sail", "Stainless mast pin"],
      length_mm: 130,
      width_mm: 110,
      height_mm: 240,
      form: "A tapered pot (top diameter 110, bottom diameter 85, height 100, wall 2) with a mast socket of diameter 10 at the rim. A mast of diameter 8 and height 140. A curved sail panel 120 wide, 130 tall and 2 thick.",
      analogy: "Borrowed from sailing: you do not fight the wind, you trim a sail to it. Here the sail is trimmed to the sun.",
    },
  ],
  open: [
    {
      name: "Semaphore Pot",
      pitch: "A herb pot with a little signal arm that rises when the water is low, like an old railway signal.",
      description:
        "A float sits in the water reservoir and is joined to a small arm on the outside of the pot. When the water is high the arm points down. When the water runs low the float drops and the arm swings up to horizontal: the signal for 'water me'. It is purely mechanical and can be read from across the room.",
      materials: ["Polypropylene pot", "Hollow float", "Pivoting signal arm"],
      length_mm: 130,
      width_mm: 110,
      height_mm: 150,
      form: "A cylindrical pot of diameter 110 and height 130 with a 2.5 wall and a reservoir 40 tall in the base. A float tube of diameter 22 on one side. A signal arm 60 long, 12 wide and 3 thick on a pivot post 150 tall.",
      analogy: "Borrowed from railway semaphore signals: the position of an arm tells the driver the state of the line, with no words and no power.",
    },
    {
      name: "Origami Sleeve",
      pitch: "A flat-packed sleeve that folds around a supermarket herb pot and becomes a water reservoir.",
      description:
        "The sleeve ships flat in an envelope. Folded along its creases it wraps the plastic pot the herb was sold in and forms a pleated reservoir underneath, so nobody has to repot anything. The pleats also let it open wider for bigger pots. Postage is the cost of a letter, not a parcel.",
      materials: ["Food-safe polypropylene sheet with living hinges", "One snap rivet"],
      length_mm: 125,
      width_mm: 125,
      height_mm: 120,
      form: "An eight-sided pleated cup: an octagonal prism of across-flats 125 and height 120 with a 1.2 wall, tapering to 95 at the base, and a folded floor forming a 25 mm reservoir.",
      analogy: "Borrowed from origami: a flat sheet becomes a rigid, watertight vessel through folds alone.",
    },
    {
      name: "Honeycomb Sill",
      pitch: "Six-sided herb cells that lock together across the sill and share water through their walls.",
      description:
        "Each cell is a hexagonal pot for one herb. Cells click together side by side like a honeycomb, so the owner can start with one and add more. Small ports in the shared walls let water pass from one cell to the next, so filling one cell waters them all.",
      materials: ["Polypropylene", "Silicone port seals"],
      length_mm: 110,
      width_mm: 96,
      height_mm: 100,
      form: "A hexagonal prism of across-corners 110 and height 100 with a 2.5 wall and a 20 mm reservoir floor. One 8 mm port in each of the six walls, 10 above the base. A dovetail tab on three walls and a slot on the other three.",
      analogy: "Borrowed from beekeeping: honeycomb cells share walls, so the colony stores more with less material.",
    },
  ],
};
