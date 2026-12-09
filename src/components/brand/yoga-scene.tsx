/**
 * Illustration for the sign-in panel: an instructor holding tree pose on a mat,
 * a studio plant, and floating shapes in the five class colours. Flat, token-
 * coloured shapes only (design system §1: "shapes, no illustrations" for UI;
 * this is the one marketing moment). It enters once and then stays still —
 * motion.md §6 rules out looping decorative motion.
 */
export function YogaScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 300"
      className={className}
      role="img"
      aria-label="Illustration of a person holding tree pose on a yoga mat"
    >
      {/* sun-like backdrop and floating class-colour shapes */}
      <circle cx="252" cy="150" r="118" fill="var(--accent)" />
      <circle cx="252" cy="150" r="118" fill="none" stroke="var(--accent-deep)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="4 10" />
      <circle cx="78" cy="58" r="24" fill="var(--cat-mint-vivid)" />
      <rect x="352" y="40" width="48" height="20" rx="10" fill="var(--cat-lilac-vivid)" transform="rotate(-24 376 50)" />
      <circle cx="384" cy="214" r="12" fill="var(--cat-rose-vivid)" />
      <circle cx="126" cy="132" r="8" fill="var(--cat-lime-vivid)" />
      <path d="M150 52 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 z" fill="var(--highlight)" />
      <path d="M352 132 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" fill="var(--highlight)" />

      {/* studio plant */}
      <g>
        <path d="M70 236 C52 206 56 176 74 160 C80 186 82 210 76 236 Z" fill="var(--cat-mint-vivid)" />
        <path d="M80 236 C82 198 100 178 122 172 C116 200 104 222 86 236 Z" fill="var(--cat-mint-vivid)" opacity="0.85" />
        <path d="M74 236 C60 214 40 206 26 210 C38 228 56 236 74 238 Z" fill="var(--cat-mint-vivid)" opacity="0.7" />
        <path d="M54 234 h52 l-7 40 a6 6 0 0 1 -6 5 h-26 a6 6 0 0 1 -6 -5 z" fill="var(--cat-lilac-vivid)" />
      </g>

      {/* mat */}
      <rect x="140" y="268" width="232" height="12" rx="6" fill="var(--primary)" />
      <rect x="140" y="268" width="24" height="12" rx="6" fill="var(--primary-strong)" opacity="0.6" />

      {/* figure in tree pose */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* bent leg, foot resting on the standing knee */}
        <path d="M256 186 L298 214 L254 228" fill="none" stroke="var(--primary)" strokeWidth="16" />
        {/* standing leg */}
        <path d="M248 186 V262" fill="none" stroke="var(--primary)" strokeWidth="17" />
        <ellipse cx="254" cy="266" rx="14" ry="5" fill="var(--ink-on-shell)" />
        {/* arms arched overhead, palms together */}
        <path d="M239 124 C208 104 212 58 249 44" fill="none" stroke="var(--ink-on-shell)" strokeWidth="9" />
        <path d="M261 124 C292 104 288 58 251 44" fill="none" stroke="var(--ink-on-shell)" strokeWidth="9" />
        {/* torso */}
        <rect x="234" y="112" width="32" height="80" rx="14" fill="var(--shell)" />
        <rect x="234" y="166" width="32" height="10" fill="var(--primary-strong)" opacity="0.5" />
        {/* neck and head */}
        <rect x="245" y="100" width="10" height="16" rx="4" fill="var(--ink-on-shell)" />
        <circle cx="250" cy="90" r="16" fill="var(--ink-on-shell)" />
        <path d="M234 88 a16 16 0 0 1 32 0 c-6 -6 -20 -7 -32 0 z" fill="var(--accent-ink)" />
        <circle cx="250" cy="68" r="8" fill="var(--accent-ink)" />
      </g>
    </svg>
  );
}
