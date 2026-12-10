"use client";
// Which of the three model lanes are connected, and the 3D and embedding engine.
import { PROVIDERS } from "@/lib/tank/types";
import { ModelMark } from "@/components/ui/badge";
import { useStatus } from "./EnterButtons";

function Dot({ on }: { on: boolean }) {
  return <span className={`inline-block size-2 shrink-0 rounded-full ${on ? "bg-foam" : "border border-mist"}`} aria-hidden />;
}

export default function ModelLanes() {
  const status = useStatus();
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {PROVIDERS.map((p) => {
        const st = status?.providers.find((x) => x.id === p.id);
        return (
          <div key={p.id} className="rounded-xl border border-line p-5">
            <div className="flex items-center gap-3 text-foam">
              <ModelMark provider={p.id} size={24} />
              <span className="text-lg font-semibold">{p.label}</span>
            </div>
            <p className="mt-1 text-sm text-mist">{p.vendor}</p>
            <p className="dt-num mt-4 text-sm break-all text-mist-hi">{st?.model ?? "checking…"}</p>
            <p className="mt-3 flex items-start gap-2 text-sm text-mist">
              <span className="mt-1.5">
                <Dot on={!!st?.live} />
              </span>
              <span>{st ? st.note : "Checking the connection."}</span>
            </p>
          </div>
        );
      })}
      <div className="rounded-xl border border-line p-5">
        <div className="text-lg font-semibold text-foam">3D and distance engine</div>
        <p className="dt-num mt-4 text-sm text-mist-hi">{status ? (status.backend ? (status.backend.cad_engine ?? "running") : "not running") : "checking…"}</p>
        <p className="mt-3 flex items-start gap-2 text-sm text-mist">
          <span className="mt-1.5">
            <Dot on={!!status?.backend} />
          </span>
          <span>
            {!status
              ? "Checking the connection."
              : status.backend
                ? `Local Python service. Embeddings: ${status.backend.embed_engine ?? "still loading"}.`
                : "The local Python service is off. Start it with npm run dev:all to get 3D models and semantic distances."}
          </span>
        </p>
      </div>
    </div>
  );
}
