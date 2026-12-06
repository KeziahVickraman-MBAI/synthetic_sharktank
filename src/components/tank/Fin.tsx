// The mark: a single fin breaking the surface. A presence, not a mascot (DESIGN.md section 1).
export function FinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M5 25 C 9 14, 15 6, 24 4 C 21 11, 21 18, 25 25 Z" fill="currentColor" />
      <path d="M2 27 C 6 25, 9 25, 12 27 S 19 29, 23 27 S 28 25, 30 27" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

/** A shark in profile, as a flat silhouette for the dark edges of a screen. */
export function SharkSilhouette({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 400 120" className={className} style={style} aria-hidden>
      <path
        fill="currentColor"
        d="M4 62 C 40 44, 92 34, 150 34 L 176 6 C 186 18, 196 30, 202 36 C 250 40, 300 50, 336 62 L 392 32 C 384 50, 380 60, 382 68 C 384 78, 390 90, 396 104 L 338 76 C 318 82, 296 86, 270 88 L 256 108 L 238 90 C 196 92, 150 90, 112 84 L 92 104 L 86 80 C 52 76, 24 70, 4 62 Z"
      />
    </svg>
  );
}
