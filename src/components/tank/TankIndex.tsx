"use client";
// /tank/<id> sends you to the stage you are up to.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { nextStage, stagePath } from "@/lib/tank/flow";
import { useTank } from "@/components/tank/TankProvider";
import { Sonar } from "@/components/ui/sonar";

export default function TankIndex() {
  const { session } = useTank();
  const router = useRouter();
  useEffect(() => {
    router.replace(stagePath(session.id, nextStage(session)));
  }, [router, session]);
  return <Sonar label="Finding your place" />;
}
