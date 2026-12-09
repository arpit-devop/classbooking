/**
 * Brand mark: a figure with arms raised and feet wide (the top of a jumping
 * jack) inside the studio-orange circle. Bold strokes so it still reads as a
 * person at 32px. Drawn with tokens so it follows the theme.
 */
export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label="Studio Booking">
      <circle cx="20" cy="20" r="20" fill="var(--accent)" />
      <g fill="none" stroke="var(--accent-ink)" strokeLinecap="round" strokeLinejoin="round">
        {/* arms raised in a V */}
        <path d="M10.5 10.5 L20 18 L29.5 10.5" strokeWidth="3" />
        {/* torso */}
        <path d="M20 17 V25" strokeWidth="3.6" />
        {/* legs in a wide stance */}
        <path d="M13.5 32.5 L20 25 L26.5 32.5" strokeWidth="3" />
      </g>
      <circle cx="20" cy="10.6" r="3.6" fill="var(--accent-ink)" />
    </svg>
  );
}

export function Logo({ size = 40, onDark = true }: { size?: number; onDark?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <LogoMark size={size} />
      <span className={`text-h3 leading-none ${onDark ? "text-ink-on-shell" : "text-ink"}`}>
        Studio Booking
      </span>
    </span>
  );
}
