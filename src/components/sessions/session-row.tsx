import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import type { SessionRow as Row } from "@/server/services/sessions";
import { formatSessionStart, formatTimeRange } from "@/lib/time";
import { cn } from "@/lib/cn";
import { DisciplineIconChip } from "./discipline";

/** List row for a session: class, time, room, instructors and a capacity pill. */
export function SessionListRow({ s, showDate = true, viewerId }: { s: Row; showDate?: boolean; viewerId?: number }) {
  const full = s.bookedCount >= s.capacity;
  const role =
    viewerId === undefined ? null : s.primaryInstructorId === viewerId ? "Primary" : "Co-instructor";
  return (
    <li>
      <Link
        href={`/sessions/${s.id}`}
        className="lift group flex items-center gap-4 rounded-md bg-surface-muted px-5 py-4 hover:bg-primary-tint/60"
      >
        <DisciplineIconChip colorKey={s.colorKey} />
        <div className="min-w-0 flex-1">
          <p className="text-h3 truncate">
            {s.classTitle}
            {s.classArchived ? <span className="text-caption text-ink-muted ml-2">(archived class)</span> : null}
          </p>
          <p className="text-small text-ink-muted flex flex-wrap items-center gap-x-3">
            <span className="tabular">
              {showDate ? formatSessionStart(s.startsAt) : formatTimeRange(s.startsAt, s.durationMin)} · {s.durationMin} min
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} aria-hidden /> {s.roomName}
            </span>
            <span>
              {s.instructorName}
              {s.coInstructorNames.length ? ` + ${s.coInstructorNames.join(", ")}` : ""}
            </span>
          </p>
        </div>
        {role ? (
          <span className="hidden rounded-full border border-border px-2.5 py-0.5 text-caption font-semibold sm:inline">{role}</span>
        ) : null}
        <span
          className={cn(
            "rounded-full px-3 py-1 text-caption font-semibold tabular whitespace-nowrap",
            full ? "hatch bg-accent-tint text-accent-on-tint" : "bg-surface text-ink",
          )}
        >
          {full ? `Full${s.waitlistedCount ? ` · ${s.waitlistedCount} waiting` : ""}` : `${s.bookedCount}/${s.capacity} booked`}
        </span>
        <ChevronRight size={20} className="text-ink-muted" aria-hidden />
      </Link>
    </li>
  );
}
