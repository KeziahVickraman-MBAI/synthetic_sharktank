// The three fixed Shark personas. Do not add more (revision brief).
export const SHARKS = [
  {
    id: "ecommerce",
    name: "Parks",
    role: "Marketplace Shark",
    focus: "Marketplace fit, trends, listing competition",
    avatar: "🛒",
  },
  {
    id: "opsfin",
    name: "Bucks",
    role: "Finance Shark",
    focus: "Sourcing, unit cost, margin, shipping/returns risk",
    avatar: "📦",
  },
  {
    id: "market",
    name: "Sparks",
    role: "Customer Shark",
    focus: "Customer demand, sentiment, go-to-market",
    avatar: "📣",
  },
] as const;

export type SharkId = (typeof SHARKS)[number]["id"];
