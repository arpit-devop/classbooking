import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { CountUp } from "./count-up";

export function StatTile({
  label,
  value,
  icon: Icon,
  tone = "muted",
  hint,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: "muted" | "accent" | "primary";
  hint?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md p-5",
        tone === "accent" ? "bg-accent-tint" : tone === "primary" ? "bg-primary-tint" : "bg-surface-muted",
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-sm",
          tone === "accent" ? "bg-accent text-accent-ink" : "bg-primary text-ink-on-primary",
        )}
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <p className="text-small text-ink-muted mt-4">{label}</p>
      <p className="text-stat tabular text-ink">
        <CountUp value={value} />
      </p>
      {hint ? <p className="text-caption text-ink-muted mt-1">{hint}</p> : null}
    </div>
  );
}
