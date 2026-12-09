import type { ColorKey } from "@/server/db/schema";

/** Discipline colour pairs. Literal class names so Tailwind can see them. */
export const CAT: Record<ColorKey, { tint: string; vivid: string; text: string; stroke: string }> = {
  mint: { tint: "bg-cat-mint", vivid: "bg-cat-mint-vivid", text: "text-cat-mint-vivid", stroke: "var(--cat-mint-vivid)" },
  peach: { tint: "bg-cat-peach", vivid: "bg-cat-peach-vivid", text: "text-cat-peach-vivid", stroke: "var(--cat-peach-vivid)" },
  rose: { tint: "bg-cat-rose", vivid: "bg-cat-rose-vivid", text: "text-cat-rose-vivid", stroke: "var(--cat-rose-vivid)" },
  lilac: { tint: "bg-cat-lilac", vivid: "bg-cat-lilac-vivid", text: "text-cat-lilac-vivid", stroke: "var(--cat-lilac-vivid)" },
  lime: { tint: "bg-cat-lime", vivid: "bg-cat-lime-vivid", text: "text-cat-lime-vivid", stroke: "var(--cat-lime-vivid)" },
};

export const COLOR_KEYS: ColorKey[] = ["mint", "peach", "rose", "lilac", "lime"];
