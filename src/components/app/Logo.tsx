export function Logo({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 100 62" fill="none" className={className} aria-label="Duvora" role="img">
      <circle cx="35" cy="31" r="27" stroke="currentColor" strokeWidth="5" />
      <circle cx="65" cy="31" r="27" stroke="currentColor" strokeWidth="5" />
      <path d="M50 8.5 A27 27 0 0 1 50 53.5 A27 27 0 0 1 50 8.5 Z" fill="currentColor" />
    </svg>
  );
}
