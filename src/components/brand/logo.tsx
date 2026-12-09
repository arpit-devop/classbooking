/**
 * Brand mark: a person with arms raised, built from the same capsule shape as
 * the capacity columns and chart bars, on a studio-orange rounded tile.
 * Drawn with tokens so it follows the theme; src/app/icon.svg is the static copy.
 */
export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label="Studio Booking">
      <rect width="40" height="40" rx="12" fill="var(--accent)" />
      <rect x="6.6" y="7.5" width="6.6" height="15" rx="3.3" fill="var(--accent-ink)" transform="rotate(-30 9.9 15)" />
      <rect x="26.8" y="7.5" width="6.6" height="15" rx="3.3" fill="var(--accent-ink)" transform="rotate(30 30.1 15)" />
      <rect x="15.8" y="17" width="8.4" height="17" rx="4.2" fill="var(--accent-ink)" />
      <circle cx="20" cy="10.5" r="4.4" fill="var(--ink-on-shell)" />
    </svg>
  );
}
