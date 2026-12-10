import { ChevronLeft, Clock, Download, MapPin, User } from "lucide-react";
import Link from "next/link";
import { AddBooking } from "@/components/bookings/add-booking";
import { SessionBookings } from "@/components/bookings/session-bookings";
import { CoInstructors } from "@/components/sessions/co-instructors";
import { DisciplineIconChip } from "@/components/sessions/discipline";
import { SessionAdmin } from "@/components/sessions/session-admin";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, ErrorBanner } from "@/components/ui/card";
import { CAT } from "@/lib/colors";
import { cn } from "@/lib/cn";
import { formatDay, formatTimeRange, studioDate, studioTime } from "@/lib/time";
import { isStaff } from "@/server/actor";
import { allowedTransitions, cancelNeedsReason } from "@/server/domain/booking-rules";
import { load, pageContext } from "@/server/page";
import { listSessionBookings, sessionContext } from "@/server/services/bookings";
import { getSession, listInstructors, listRooms } from "@/server/services/sessions";
import { waitlistPositions } from "@/server/services/waitlist";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, db } = await pageContext();
  const id = Number((await params).id);
  const res = await load(() => getSession(db, actor, Number.isInteger(id) ? id : -1));
  if (res.error) {
    return (
      <div className="max-w-xl">
        <h1 className="text-h1 mb-4">Session</h1>
        <ErrorBanner message={res.error.message} />
      </div>
    );
  }
  const s = res.data;
  const staff = isStaff(actor);
  const [bookings, places, rooms, instructors] = await Promise.all([
    listSessionBookings(db, actor, id),
    waitlistPositions(db, id), // getSession above already checked access
    staff ? listRooms(db) : Promise.resolve([]),
    staff ? listInstructors(db) : Promise.resolve([]),
  ]);

  const ctx = sessionContext({ startsAt: new Date(s.startsAt) });
  const rows = bookings.map((b) => ({
    id: b.id,
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    // Nobody is promoted once the session starts, so a place in line means nothing then.
    waitlistPosition: ctx.sessionStarted ? null : (places.get(b.id)?.position ?? null),
    memberName: b.memberName,
    memberEmail: b.memberEmail,
    // Same rules the API enforces; instructors may only settle, not cancel.
    actions: allowedTransitions(b.status, ctx).filter((t) => staff || t !== "cancelled"),
    cancelNeedsReason: cancelNeedsReason(b.status, ctx),
  }));
  // A deactivated instructor isn't offered for new sessions, but must stay in this
  // session's own list, or the form would show someone else as its instructor.
  const instructorOptions = instructors.some((i) => i.id === s.primaryInstructorId)
    ? instructors
    : [{ id: s.primaryInstructorId, name: `${s.instructorName} (deactivated)` }, ...instructors];
  const full = s.bookedCount >= s.capacity;
  const toSettle = bookings.filter((b) => b.status === "booked").length;

  return (
    <div>
      <Link href={`/classes/${s.classId}`} className="text-small text-ink-muted mb-4 inline-flex items-center gap-1 hover:underline">
        <ChevronLeft size={16} aria-hidden /> {s.classTitle}
      </Link>

      <div className={cn("relative mb-6 overflow-hidden rounded-lg p-6", CAT[s.colorKey].tint)}>
        <span aria-hidden className={cn("absolute -right-12 -bottom-16 h-48 w-48 rounded-full opacity-30", CAT[s.colorKey].vivid)} />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <DisciplineIconChip colorKey={s.colorKey} size={56} onTint />
            <div>
              <p className="text-overline text-ink-muted">
                {ctx.sessionStarted ? "Session started" : "Upcoming session"}
                {s.classArchived ? " · Archived class" : ""}
              </p>
              <h1 className="text-h1">{s.classTitle}</h1>
              <p className="text-small mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1 tabular">
                  <Clock size={16} aria-hidden /> {formatDay(s.startsAt)} · {formatTimeRange(s.startsAt, s.durationMin)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={16} aria-hidden /> {s.roomName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User size={16} aria-hidden /> {s.instructorName} (primary)
                </span>
              </p>
              <div className="mt-4">
                <p className="text-overline text-ink-muted mb-2">Co-instructors</p>
                <CoInstructors
                  sessionId={s.id}
                  canEdit={staff}
                  current={s.coInstructors}
                  candidates={instructors
                    .filter((i) => i.id !== s.primaryInstructorId && !s.coInstructors.some((c) => c.id === i.id))
                    .map((i) => ({ id: i.id, name: i.name }))}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="rounded-md bg-surface px-5 py-4 text-center">
              <p className="text-caption text-ink-muted">Booked</p>
              <p className="text-h1 tabular">
                {s.bookedCount}
                <span className="text-h3 text-ink-muted">/{s.capacity}</span>
              </p>
            </div>
            <div className={cn("rounded-md px-5 py-4 text-center", s.waitlistedCount ? "hatch bg-accent-tint" : "bg-surface")}>
              <p className="text-caption text-ink-muted">Waitlist</p>
              <p className="text-h1 tabular">{s.waitlistedCount}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-h2">Bookings</h2>
          <p className="text-small text-ink-muted">
            {full ? `Full${s.waitlistedCount ? ` · ${s.waitlistedCount} waiting` : ""}` : `${s.capacity - s.bookedCount} spots left`}
            {ctx.sessionStarted && toSettle ? ` · ${toSettle} still to mark attended or no-show` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/sessions/${s.id}/attendance.csv`} className={buttonClass("outline")} download>
            <Download size={18} aria-hidden /> Export CSV
          </a>
          {staff ? (
            <SessionAdmin
              sessionId={s.id}
              classId={s.classId}
              rooms={rooms.map((r) => ({ id: r.id, name: r.name }))}
              instructors={instructorOptions.map((i) => ({ id: i.id, name: i.name }))}
              initial={{
                date: studioDate(new Date(s.startsAt)),
                time: studioTime(new Date(s.startsAt)),
                durationMin: s.durationMin,
                capacity: s.capacity,
                roomId: s.roomId,
                primaryInstructorId: s.primaryInstructorId,
              }}
            />
          ) : null}
          {staff && !ctx.sessionStarted ? <AddBooking sessionId={s.id} full={full} /> : null}
        </div>
      </div>

      {rows.length ? (
        <SessionBookings rows={rows} />
      ) : (
        <EmptyState
          title="No bookings yet"
          body={staff && !ctx.sessionStarted ? "Book the first member into this session." : undefined}
        />
      )}
    </div>
  );
}
