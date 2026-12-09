import { AlertTriangle, Check, CheckCheck, Hourglass, UserX, X, type LucideIcon } from "lucide-react";
import type { BookingStatus } from "@/server/db/schema";
import { cn } from "@/lib/cn";

type BadgeKind = BookingStatus | "expiring" | "expired" | "active";

/** The single source of truth for status colours (design system §3). */
const BADGE: Record<BadgeKind, { label: string; cls: string; icon: LucideIcon; dot: string }> = {
  booked: { label: "Booked", cls: "bg-primary-tint text-primary-strong", icon: Check, dot: "bg-primary-strong" },
  waitlisted: { label: "Waitlisted", cls: "bg-accent-tint text-accent-on-tint", icon: Hourglass, dot: "bg-accent" },
  cancelled: { label: "Cancelled", cls: "bg-neutral-tint text-neutral-ink", icon: X, dot: "bg-neutral-ink" },
  attended: { label: "Attended", cls: "bg-success-tint text-success", icon: CheckCheck, dot: "bg-success" },
  no_show: { label: "No Show", cls: "bg-danger-tint text-danger", icon: UserX, dot: "bg-danger" },
  expiring: { label: "Expiring soon", cls: "bg-accent-tint text-accent-on-tint", icon: Hourglass, dot: "bg-accent" },
  expired: { label: "Expired", cls: "bg-danger-tint text-danger", icon: AlertTriangle, dot: "bg-danger" },
  active: { label: "Active", cls: "bg-success-tint text-success", icon: Check, dot: "bg-success" },
};

export const statusDot = (s: BadgeKind) => BADGE[s].dot;
export const statusLabel = (s: BadgeKind) => BADGE[s].label;

export function StatusBadge({ status, pop, className }: { status: BadgeKind; pop?: boolean; className?: string }) {
  const b = BADGE[status];
  const Icon = b.icon;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-caption font-semibold whitespace-nowrap",
        b.cls,
        pop && "badge-pop",
        className,
      )}
    >
      <Icon size={14} strokeWidth={1.75} aria-hidden />
      {b.label}
    </span>
  );
}
