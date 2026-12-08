// Stage page. Keep this file a server component: it only opts the route out of the
// "instant navigation" check (the screen waits for the session, by design) and renders the screen.
import IdeasScreen from "@/components/tank/ideas/IdeasScreen";

export const instant = false;

export default function Page() {
  return <IdeasScreen />;
}
