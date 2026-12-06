// The Shark roster for the Deep Tank journey. The full personas (expertise, investment style,
// past deals, pet hates) are loaded from the knowledge graph in config/tank/shark-graph.json.
// These are invented characters: any "past deals" are fictional.
export const TANK_SHARKS = [
  { id: "parks", name: "Parks", role: "Marketplace Shark", focus: "Where it would sell, who else already sells it, how a shopper finds it.", contrarian: false },
  { id: "bucks", name: "Bucks", role: "Finance Shark", focus: "Unit cost, margin, tooling, shipping and returns.", contrarian: false },
  { id: "sparks", name: "Sparks", role: "Customer Shark", focus: "Whether a real person wants it, and still uses it after a month.", contrarian: false },
  { id: "snarks", name: "Snarks", role: "Contrarian Shark", focus: "Penalises anything generic or close to the baseline.", contrarian: true },
] as const;

export type TankSharkId = (typeof TANK_SHARKS)[number]["id"];
export const tankShark = (id: string) => TANK_SHARKS.find((s) => s.id === id) ?? TANK_SHARKS[0];
