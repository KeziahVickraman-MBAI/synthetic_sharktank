// How wide a stage's page may grow. Most stages read best at 1200px; the Prototype is a workspace
// (ideas, a 3D view and its tools side by side), so on a large screen or a projector it may use up
// to 1600px. The stage bar uses the same width, so the edges line up. Full class names, so Tailwind
// finds them.
const WIDE = new Set(["studio"]);

export const stageWidth = (segment: string | null | undefined) => (segment && WIDE.has(segment) ? "max-w-[1600px]" : "max-w-[1200px]");
