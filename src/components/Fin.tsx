// Shark fin logo mark.
export default function Fin({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M4 25 C 10 24, 14 14, 15 4 C 20 10, 25 18, 28 25 Z" fill="currentColor" />
      <path d="M2 27.5 Q 9 25.5 16 27.5 T 30 27.5" stroke="currentColor" strokeWidth="1.6" fill="none" opacity="0.6" />
    </svg>
  );
}
