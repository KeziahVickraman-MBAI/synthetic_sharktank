import { Suspense } from "react";
import TankIntroduction from "@/components/TankIntroduction";
export default function Home() {
  return <Suspense fallback={<p className="text-slate">Opening the tank…</p>}><TankIntroduction /></Suspense>;
}
