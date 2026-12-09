import { Dumbbell, Flame, Leaf, Music, Sparkles, type LucideIcon } from "lucide-react";
import type { ColorKey } from "@/server/db/schema";
import { CAT } from "@/lib/colors";
import { cn } from "@/lib/cn";

export const DISCIPLINE_ICON: Record<ColorKey, LucideIcon> = {
  mint: Leaf,
  peach: Music,
  rose: Flame,
  lilac: Sparkles,
  lime: Dumbbell,
};

/** 48px progress ring in the class colour, with the discipline icon inside. */
export function FillRing({ colorKey, pct, size = 48 }: { colorKey: ColorKey; pct: number; size?: number }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const Icon = DISCIPLINE_ICON[colorKey];
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <span className="relative inline-flex" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface)" strokeWidth={4} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={CAT[colorKey].stroke}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          className="ring-arc"
        />
      </svg>
      <Icon size={20} strokeWidth={1.75} className="absolute inset-0 m-auto text-ink" aria-hidden />
    </span>
  );
}

export function DisciplineDot({ colorKey, className }: { colorKey: ColorKey; className?: string }) {
  return <span className={cn("inline-block h-2.5 w-2.5 rounded-full", CAT[colorKey].vivid, className)} aria-hidden />;
}

export function DisciplineIconChip({ colorKey, size = 48, onTint }: { colorKey: ColorKey; size?: number; onTint?: boolean }) {
  const Icon = DISCIPLINE_ICON[colorKey];
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full text-ink", onTint ? "bg-surface" : CAT[colorKey].tint)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon size={20} strokeWidth={1.75} />
    </span>
  );
}
