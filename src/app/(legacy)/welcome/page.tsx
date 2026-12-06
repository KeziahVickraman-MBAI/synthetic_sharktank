import { Suspense } from "react";
import { redirect } from "next/navigation";
type Query = Promise<Record<string, string | string[] | undefined>>;
async function LegacyWelcome({ searchParams }: { searchParams: Query }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) value.forEach(v => params.append(key, v));
    else if (value !== undefined) params.set(key, value);
  }
  return redirect(`/classic?${params.toString()}`);
}
export default function WelcomePage({ searchParams }: { searchParams: Query }) {
  return <Suspense fallback={<p>Opening the tank…</p>}><LegacyWelcome searchParams={searchParams} /></Suspense>;
}
