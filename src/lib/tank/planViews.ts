// The three Plan-stage views. Kept apart from plan.ts so browser code can import the list
// without pulling in the panel and persona code that only runs on the server.
export const PLAN_VIEWS = [
  { id: "launch", label: "Launch plan", hint: "What to do next with the winning idea" },
  { id: "map", label: "Idea map", hint: "Every industry and idea, with the ones you kept" },
  { id: "log", label: "Journey log", hint: "Everything that happened, in order" },
] as const;
export type PlanView = (typeof PLAN_VIEWS)[number]["id"];
export const isPlanView = (v: string | null): v is PlanView => PLAN_VIEWS.some((p) => p.id === v);
