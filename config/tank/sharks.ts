// The Shark roster for the journey. The full personas (expertise, investment style, past deals,
// pet hates) are loaded from the knowledge graph in config/tank/shark-graph.json.
// These are invented characters: any "past deals" are fictional.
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
  /** The lenses this Shark is the panel's expert on. The prompt tells the Shark to be decisive there (tank_shark v1.1). */
  home: readonly ("desirability" | "feasibility" | "viability" | "market_need" | "novelty")[];
}

export const TANK_SHARKS: readonly TankShark[] = [
  { id: "parks", name: "Parks", role: "Marketplace Shark", focus: "Where it would sell, who else already sells it, how a shopper finds it.", contrarian: false, image: "/sharks/mei-lin-v1.png", alt: "Parks, a blue shark holding a shopping bag", home: ["market_need"] },
  { id: "bucks", name: "Bucks", role: "Finance Shark", focus: "Unit cost, margin, tooling, shipping and returns.", contrarian: false, image: "/sharks/arjun-v1.png", alt: "Bucks, a teal shark with glasses holding a gold coin", home: ["viability", "feasibility"] },
  { id: "sparks", name: "Sparks", role: "Customer Shark", focus: "Whether a real person wants it, and still uses it after a month.", contrarian: false, image: "/sharks/sofia-v1.png", alt: "Sparks, a lavender shark holding a heart speech bubble", home: ["desirability"] },
  { id: "snarks", name: "Snarks", role: "Contrarian Shark", focus: "Penalises anything generic or close to the baseline.", contrarian: true, image: null, alt: "Snarks, the Contrarian Shark", home: ["novelty"] },
];

export type TankSharkId = TankShark["id"];
export const tankShark = (id: string): TankShark => TANK_SHARKS.find((s) => s.id === id) ?? TANK_SHARKS[0];
