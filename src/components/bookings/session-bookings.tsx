"use client";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatTimestamp } from "@/lib/time";
import { cn } from "@/lib/cn";
import type { BookingStatus } from "@/server/db/schema";
import type { ManualTarget } from "@/server/domain/booking-rules";
import { BookingActions } from "./booking-actions";

export type SessionBookingRow = {
  id: number;
  status: BookingStatus;
  createdAt: string;
  waitlistPosition: number | null;
  memberName: string;
  memberEmail: string;
  actions: ManualTarget[];
  cancelNeedsReason: boolean;
};

export function SessionBookings({ rows }: { rows: SessionBookingRow[] }) {
  const { highlight } = useToast();
  return (
    <div className="overflow-x-auto rounded-lg bg-surface">
      <table className="w-full min-w-[720px] text-small">
        <thead>
          <tr className="text-overline text-ink-muted text-left">
            <th className="px-4 py-3">Member</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Booked at</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const flashing = highlight.has(r.id);
            return (
              <tr key={r.id} className={cn("h-14 border-t border-border hover:bg-surface-muted", flashing && "row-flash")}>
                <td className="px-4 py-2">
                  <Link href={`/bookings/${r.id}`} className="font-semibold hover:underline">
                    {r.memberName}
                  </Link>
                  <p className="text-caption text-ink-muted">{r.memberEmail}</p>
                </td>
                <td className="px-4 py-2 *:align-middle">
                  <StatusBadge status={r.status} pop={flashing} />
                  {r.waitlistPosition ? (
                    <span className="ml-2 text-caption font-semibold text-ink-muted tabular whitespace-nowrap">
                      #{r.waitlistPosition} in line
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-2 tabular text-ink-muted">{formatTimestamp(r.createdAt)}</td>
                <td className="px-4 py-2">
                  <BookingActions
                    bookingId={r.id}
                    actions={r.actions}
                    memberName={r.memberName}
                    cancelNeedsReason={r.cancelNeedsReason}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
