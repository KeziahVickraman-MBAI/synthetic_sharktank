// The mark: a single fin breaking the surface. Used as the logo and as the stand-in for a Shark
// that has no picture.
export function FinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M5 25 C 9 14, 15 6, 24 4 C 21 11, 21 18, 25 25 Z" fill="currentColor" />
      <path d="M2 27 C 6 25, 9 25, 12 27 S 19 29, 23 27 S 28 25, 30 27" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
