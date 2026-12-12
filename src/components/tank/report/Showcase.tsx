import { moonshots } from "@/lib/tank/practicality";
import type { TankSession } from "@/lib/tank/types";
export default function Showcase({ session }: { session: TankSession }) {
  const rows = moonshots(session);
  return <section className="space-y-3 border-t border-line pt-6"><h2 className="text-xl font-semibold">Worth showcasing</h2><p className="text-sm text-mist">High-novelty ideas with a low initial or current practicality score are kept here, even if they were not shortlisted. They may be useful demonstrations or research directions.</p>{rows.length ? <ul className="space-y-4">{rows.map(r => <li key={r.idea.id}><h3 className="font-semibold">{r.idea.name}</h3><p className="text-sm">{r.idea.pitch}</p><p className="text-sm text-mist">Novelty {r.novelty}/100 · AI estimate {r.estimate?.score ?? "pending"}/100{r.shark !== null ? ` → Shark score ${r.shark}/100` : ""}</p><p className="text-sm text-mist">{r.estimate?.reason}</p></li>)}</ul> : <p className="text-sm text-mist">No measured moonshots in this run yet. No ideas were removed on that basis.</p>}</section>;
}
