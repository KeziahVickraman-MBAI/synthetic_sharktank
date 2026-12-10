"use client";
// The plan's diagrams on a page of their own, at full width (/tank/[id]/report/diagrams?view=…).
// The Plan stage links here instead of scrolling a tall diagram inside its page.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { stagePath } from "@/lib/tank/flow";
import { reportModel } from "@/lib/tank/exports";
import { isPlanView } from "@/lib/tank/planViews";
import { useTank } from "@/components/tank/TankProvider";
import { Panel } from "@/components/ui/panel";
import PlanBoard from "./PlanBoard";

export default function DiagramsScreen() {
  const { session } = useTank();
  const router = useRouter();
  const q = useSearchParams().get("view");
  const initial = isPlanView(q) ? q : "launch";
  const m = reportModel(session);
  const back = stagePath(session.id, "report");
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href={back} className="dt-link inline-flex min-h-11 items-center gap-2 text-[15px]">
          <ArrowLeft className="size-4" aria-hidden />
          Back to the plan
        </Link>
        <h1 className="text-2xl sm:text-3xl">Plan diagrams{m ? `: ${m.idea.name}` : ""}</h1>
      </div>
      {!m ? (
        <Panel>
          <p className="font-medium text-foam">There is no plan yet.</p>
          <p className="mt-2 text-mist-hi">
            The Sharks have not judged a shortlist. Go to the{" "}
            <Link href={stagePath(session.id, "sharks")} className="dt-link">
              Sharks stage
            </Link>{" "}
            first.
          </p>
        </Panel>
      ) : (
        <PlanBoard session={session} initial={initial} onViewChange={(v) => router.replace(`${back}/diagrams?view=${v}`, { scroll: false })} />
      )}
    </div>
  );
}
