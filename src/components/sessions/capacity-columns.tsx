import Link from "next/link";
import type { SessionRow } from "@/server/services/sessions";
import { CAT } from "@/lib/colors";
import { studioTime } from "@/lib/time";
import { DISCIPLINE_ICON } from "./discipline";

/** One capsule per session: fill = booked / capacity, hatched cap = waitlist. */
export function CapacityColumns({ sessions, compact }: { sessions: SessionRow[]; compact?: boolean }) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {sessions.map((s) => {
        const pct = Math.min(1, s.bookedCount / s.capacity);
        const Icon = DISCIPLINE_ICON[s.colorKey];
        const full = s.bookedCount >= s.capacity;
        const label = `${s.classTitle} at ${studioTime(s.startsAt)}: ${s.bookedCount} of ${s.capacity} booked${s.waitlistedCount ? `, ${s.waitlistedCount} waiting` : ""}`;
        return (
          <Link key={s.id} href={`/sessions/${s.id}`} aria-label={label} className="lift flex w-16 shrink-0 flex-col items-center gap-2">
            <div className={`relative flex ${compact ? "h-36 bg-surface" : "h-48 bg-surface-muted"} w-16 flex-col justify-end overflow-hidden rounded-full`}>
              {s.waitlistedCount > 0 ? (
                <div className="hatch absolute inset-x-0 top-0 h-6" title={`${s.waitlistedCount} waiting`} />
              ) : null}
              <div
                className={`bar-grow ${CAT[s.colorKey].vivid} rounded-full`}
                style={{ height: `max(60px, ${pct * 100}%)` }}
              />
              <span className="absolute bottom-3 left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full bg-shell text-ink-on-shell">
                <Icon size={18} strokeWidth={1.75} aria-hidden />
              </span>
            </div>
            <span className="text-caption text-center tabular text-ink-muted">
              {studioTime(s.startsAt)}
              <br />
              <span className="font-semibold text-ink">
                {s.bookedCount}/{s.capacity}
              </span>
              {full && s.waitlistedCount ? <span className="block">+{s.waitlistedCount} wait</span> : null}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
