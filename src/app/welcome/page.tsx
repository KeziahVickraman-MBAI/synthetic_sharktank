import { Suspense } from "react";
import TankIntroduction from "@/components/TankIntroduction";

export default function WelcomePage() {
  return <Suspense fallback={<p className="text-slate">Opening the pitch room…</p>}><TankIntroduction /></Suspense>;
}
