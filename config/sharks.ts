// The three fixed Shark personas. Do not add more (revision brief).
export const SHARKS = [
  {
    id: "ecommerce",
    name: "Mei Lin Tan",
    role: "E-commerce Specialist",
    focus: "Marketplace fit, trends, listing competition",
    avatar: "🛒",
  },
  {
    id: "opsfin",
    name: "Arjun Rao",
    role: "Operations & Finance Shark",
    focus: "Sourcing, unit cost, margin, shipping/returns risk",
    avatar: "📦",
  },
  {
    id: "market",
    name: "Sofia Reyes",
    role: "Market Acceptance Shark",
    focus: "Customer demand, sentiment, go-to-market",
    avatar: "📣",
  },
] as const;

export type SharkId = (typeof SHARKS)[number]["id"];
