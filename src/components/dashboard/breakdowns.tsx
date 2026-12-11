import Link from "next/link";
import type { BookingStatus, ColorKey } from "@/server/db/schema";
import { statusDot, statusLabel } from "@/components/ui/status-badge";
import { CAT } from "@/lib/colors";
import { cn } from "@/lib/cn";

const ORDER: BookingStatus[] = ["booked", "waitlisted", "attended", "no_show", "cancelled"];

export function StatusBreakdown({ rows }: { rows: { status: string; n: number }[] }) {
  const counts = new Map(rows.map((r) => [r.status, r.n]));
  const total = rows.reduce((s, r) => s + r.n, 0);
  return (
    <div className="pb-5">
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-surface-muted" role="img"
        aria-label={ORDER.map((s) => `${statusLabel(s)} ${counts.get(s) ?? 0}`).join(", ")}>
        {ORDER.map((s) => {
          const n = counts.get(s) ?? 0;
          return n ? <span key={s} className={statusDot(s)} style={{ width: `${(n / Math.max(1, total)) * 100}%` }} /> : null;
        })}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
        {ORDER.map((s) => (
          <li key={s}>
            <Link href={`/bookings?status=${s}`} className="flex items-center gap-2 text-small hover:underline">
              <span className={cn("h-2.5 w-2.5 rounded-full", statusDot(s))} aria-hidden />
              <span className="text-ink-muted">{statusLabel(s)}</span>
              <span className="ml-auto font-semibold tabular">{counts.get(s) ?? 0}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ClassBreakdown({
  rows,
  twoColumn,
}: {
  rows: { class_id: number; title: string; color_key: string; n: number }[];
  twoColumn?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-small text-ink-muted">No bookings yet.</p>;
  return (
    <ol className={cn("grid gap-x-10 gap-y-3.5", twoColumn && "sm:grid-cols-2")}>
      {rows.map((r) => (
        <li key={r.class_id}>
          <Link href={`/bookings?classId=${r.class_id}`} className="group block">
            <div className="flex items-center gap-2 text-small">
              <span className={cn("h-2.5 w-2.5 rounded-full", CAT[r.color_key as ColorKey].vivid)} aria-hidden />
              <span className="font-semibold group-hover:underline">{r.title}</span>
              <span className="ml-auto tabular text-ink-muted">{r.n} bookings</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}
