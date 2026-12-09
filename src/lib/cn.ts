import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the design system's type classes so "text-small" and
// "text-ink-muted" aren't treated as conflicting text utilities.
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["stat", "h1", "h2", "h3", "body", "small", "caption", "overline"] }],
    },
  },
});

/** Join class names; later classes win over conflicting earlier ones (e.g. a px-0 override). */
export function cn(...parts: (string | false | null | undefined)[]) {
  return merge(parts.filter(Boolean).join(" "));
}
