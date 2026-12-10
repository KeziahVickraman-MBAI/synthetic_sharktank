// Stage page. Keep this file a server component: it only opts the route out of the
// "instant navigation" check (the screen waits for the session, by design) and renders the screen.
import TreeScreen from "@/components/tank/tree/TreeScreen";

export const instant = false;

export default function Page() {
  return <TreeScreen />;
}
