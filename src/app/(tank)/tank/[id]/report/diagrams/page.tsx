// The plan's diagrams at full width. Keep this file a server component: it only opts the route out
// of the "instant navigation" check (the screen waits for the session, by design) and renders the screen.
import DiagramsScreen from "@/components/tank/report/DiagramsScreen";

export const instant = false;

export default function Page() {
  return <DiagramsScreen />;
}
