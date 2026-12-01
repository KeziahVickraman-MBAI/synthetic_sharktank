"use client";
// Shown while an output slot is being filled (by the AI or, unseen, by the operator).
// Deliberately identical in both cases.
export default function Generating({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center gap-4 py-16 text-center">
      <span className="relative flex h-4 w-4">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
        <span className="relative inline-flex h-4 w-4 rounded-full bg-gold" />
      </span>
      <div className="display text-3xl">Generating…</div>
      <p className="text-sm text-muted max-w-md">{text}</p>
    </div>
  );
}
