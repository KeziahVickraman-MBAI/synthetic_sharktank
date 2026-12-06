// The shell around every stage: loads the session, shows the stage rail.
import { Suspense } from "react";
import TankShell from "@/components/tank/TankShell";
import { Sonar } from "@/components/ui/sonar";

export default function TankSessionLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Sonar label="Opening your tank" className="py-32" />}>
      <TankShell>{children}</TankShell>
    </Suspense>
  );
}
