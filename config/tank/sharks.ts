// The Shark roster for the journey. The Sharks are cartoon characters with their own names.
// Each one's judging style is modelled on the public investing record of a real investor
// (`modelled_on`); the sourced record itself (deals, stated rules, pet hates) is the knowledge
// graph in config/tank/shark-graph.json. Nothing a Shark says is a statement by the person named.
//
// `image` is a file under public/. Snarks has no picture yet: add one (for example
// public/sharks/snarks-v1.png, made with the same prompt family as the others in
// public/sharks/generation-prompts.json) and put its path here. Until then Snarks shows a fin mark.
export interface TankShark {
  id: "parks" | "bucks" | "sparks" | "snarks";
  name: string;
  role: string;
  focus: string;
  contrarian: boolean;
  image: string | null;
  alt: string;
  /** The lens this Shark is the panel's expert on. The prompt tells the Shark to be decisive there (tank_shark v1.1 onwards). */
  home: readonly ("desirability" | "viability" | "feasibility")[];
  /** The real investors whose public record the judging style is modelled on. Never shown as the speaker. */
  modelled_on: readonly string[];
  /** One line for the introduction: how this Shark judges. */
  intro: string;
}

export const TANK_SHARKS: readonly TankShark[] = [
  {
    id: "parks",
    name: "Parks",
    role: "E-commerce and retail Shark",
    focus: "Whether a shopper gets it in one sentence, wants it on sight and can afford it.",
    contrarian: false,
    image: "/sharks/mei-lin-v1.png",
    alt: "Parks, a blue shark holding a shopping bag",
    home: ["desirability"],
    modelled_on: ["Lori Greiner"],
    intro: "Asks whether a shopper understands it in one sentence, sees it solve a real problem, and would not want to give it back.",
  },
  {
    id: "bucks",
    name: "Bucks",
    role: "Money Shark",
    focus: "What it costs to make and support, when the money comes back, and whether the price asked makes sense.",
    contrarian: false,
    image: "/sharks/arjun-v1.png",
    alt: "Bucks, a teal shark with glasses holding a gold coin",
    home: ["viability"],
    modelled_on: ["Kevin O'Leary"],
    intro: "Follows the money: what one unit costs, when the cash comes back, and whether the targets are ones the seller can hit.",
  },
  {
    id: "sparks",
    name: "Sparks",
    role: "Marketing and brand Shark",
    focus: "The story, the brand and the people behind it: who it is for, and whether they would talk about it.",
    contrarian: false,
    image: "/sharks/sofia-v1.png",
    alt: "Sparks, a lavender shark holding a heart speech bubble",
    home: ["desirability"],
    modelled_on: ["Barbara Corcoran", "Daymond John"],
    intro: "Judges the brand and the people: who it is for, the story a buyer would repeat, and whether the claims can be proved.",
  },
  {
    id: "snarks",
    name: "Snarks",
    role: "Contrarian Shark",
    focus: "Whether the device really does what the pitch says, and whether anyone would notice if it were one more of the same.",
    contrarian: true,
    image: null,
    alt: "Snarks, the Contrarian Shark, shown as a red fin",
    home: ["feasibility"],
    modelled_on: ["Mark Cuban"],
    intro: "Is here to be unimpressed: tests whether the technology really does what is claimed, and takes points off anything generic.",
  },
];

export type TankSharkId = TankShark["id"];
export const tankShark = (id: string): TankShark => TANK_SHARKS.find((s) => s.id === id) ?? TANK_SHARKS[0];

const names = (list: readonly string[]) => (list.length <= 1 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

/** The line shown wherever a persona is shown or exported. */
export const SHARK_DISCLAIMER = "A simulation for a class project. Not affiliated with or endorsed by the people named; nothing here is a real statement by them.";
/** "Judging style modelled on the public investing record of Lori Greiner." */
export const modelledOnLine = (id: string): string => `Judging style modelled on the public investing record of ${names(tankShark(id).modelled_on)}.`;
