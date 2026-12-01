"use client";
// Shown while an output slot is being filled (by the AI or, unseen, by the operator).
// Deliberately identical in both cases.
export default function Generating({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center gap-4 py-16 text-center">
      <span className="relative flex h-4 w-4">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ink opacity-30" />
        <span className="relative inline-flex h-4 w-4 rounded-full bg-ink" />
      </span>
      <div className="heading text-2xl">Generating…</div>
      <p className="text-sm text-slate max-w-md">{text}</p>
    </div>
  );
}
