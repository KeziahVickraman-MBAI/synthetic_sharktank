// The four Plan-stage views. Kept apart from plan.ts so browser code can import the list
// without pulling in the panel and persona code that only runs on the server.
export const PLAN_VIEWS = [
  { id: "launch", label: "Launch plan", hint: "Eight weeks in four phases: who does what, the rough cost and the pass/fail gate that ends each phase. Select a box for the detail; the cards underneath hold the parts list, the AI route, the Sharks' tests and the paperwork" },
  { id: "weeks", label: "Week by week", hint: "The same plan on a calendar, starting next Monday, with each gate on its day" },
  { id: "map", label: "Idea map", hint: "Every industry and idea, with the ones you kept" },
  { id: "log", label: "Journey log", hint: "Everything that happened, in order" },
] as const;
export type PlanView = (typeof PLAN_VIEWS)[number]["id"];
export const isPlanView = (v: string | null): v is PlanView => PLAN_VIEWS.some((p) => p.id === v);
