// The Double Diamond, grouped into the app's two main functions (Ideate, Evaluate),
// with the refine loop from Deliver back to Develop.
// Adapted from the Design Council's Double Diamond (CC BY 4.0).

export const STAGES = [
  { name: "Discover", fn: "Ideate", text: "Understand customers and constraints." },
  { name: "Define", fn: "Ideate", text: "Confirm the opportunity and brief." },
  { name: "Develop", fn: "Ideate", text: "Generate, compare and improve ideas." },
  { name: "Deliver", fn: "Evaluate", text: "Assess a direction and prepare to test it." },
] as const;

export default function DoubleDiamond() {
  return (
    <figure className="space-y-5">
      <svg
        viewBox="0 0 720 340"
        className="mx-auto w-full max-w-[640px]"
        role="img"
        aria-label="Double Diamond. Ideate covers Discover, Define and Develop. Evaluate covers Deliver. An arrow labelled refine loops from Deliver back to Develop."
      >
        <defs>
          <marker id="dd-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 Z" fill="#176c68" />
          </marker>
        </defs>
        {/* Function brackets */}
        <text x="20" y="28" fill="#152c40" fontSize="28" fontWeight="600">Ideate</text>
        <path d="M20 36 V44 H533 V36" fill="none" stroke="#152c40" strokeWidth="2" />
        <text x="547" y="28" fill="#152c40" fontSize="28" fontWeight="600">Evaluate</text>
        <path d="M547 36 V44 H700 V36" fill="none" stroke="#152c40" strokeWidth="2" />
        {/* Diamond 1: find the right problem */}
        <path d="M20 165 L185 60 L185 270 Z" fill="#eff5fb" stroke="#285d8a" strokeWidth="2" />
        <path d="M185 60 L350 165 L185 270 Z" fill="#152c40" />
        {/* Diamond 2: find the right solution */}
        <path d="M370 165 L535 60 L535 270 Z" fill="#e8f2ef" stroke="#176c68" strokeWidth="2" />
        <path d="M535 60 L700 165 L535 270 Z" fill="#176c68" />
        <text x="108" y="175" textAnchor="middle" fill="#152c40" fontSize="30" fontWeight="600">Discover</text>
        <text x="245" y="175" textAnchor="middle" fill="#ffffff" fontSize="30" fontWeight="600">Define</text>
        <text x="455" y="175" textAnchor="middle" fill="#152c40" fontSize="30" fontWeight="600">Develop</text>
        <text x="598" y="175" textAnchor="middle" fill="#ffffff" fontSize="30" fontWeight="600">Deliver</text>
        {/* Refine loop: Deliver back to Develop */}
        <path d="M620 222 C 650 330, 440 330, 466 236" fill="none" stroke="#176c68" strokeWidth="3" markerEnd="url(#dd-arrow)" />
        <text x="545" y="334" textAnchor="middle" fill="#176c68" fontSize="26" fontWeight="600">refine</text>
      </svg>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((s, i) => (
          <li key={s.name}>
            <p className="text-xs font-medium text-slate">
              {s.fn} · 0{i + 1}
            </p>
            <h3 className="mt-0.5 font-semibold">{s.name}</h3>
            <p className="mt-1 text-sm text-slate">{s.text}</p>
          </li>
        ))}
      </ol>
      <figcaption className="text-sm font-medium">You leave with a direction to validate, not proof of a viable business.</figcaption>
    </figure>
  );
}
