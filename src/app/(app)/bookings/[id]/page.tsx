import { ArrowRight, ChevronLeft, Lock } from "lucide-react";
import Link from "next/link";
import { AddNote } from "@/components/bookings/add-note";
import { BookingActions } from "@/components/bookings/booking-actions";
import { MemberLink } from "@/components/bookings/member-link";
import { DisciplineIconChip } from "@/components/sessions/discipline";
import { Card, ErrorBanner } from "@/components/ui/card";
import { StatusBadge, statusDot } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { formatPlainDate, formatSessionStart, formatTimestamp } from "@/lib/time";
import { load, pageContext } from "@/server/page";
import { getBookingDetail } from "@/server/services/bookings";
import { membershipState } from "@/server/services/members";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, db } = await pageContext();
  const id = Number((await params).id);
  const res = await load(() => getBookingDetail(db, actor, Number.isInteger(id) ? id : -1));
  if (res.error) {
    return (
      <div className="max-w-xl">
        <h1 className="text-h1 mb-4">Booking</h1>
        <ErrorBanner message={res.error.message} />
      </div>
    );
  }
  const b = res.data;
  const state = membershipState(b.membershipExpiresOn);

  return (
    <div>
      <Link href="/bookings" className="text-small text-ink-muted mb-4 inline-flex items-center gap-1 hover:underline">
        <ChevronLeft size={16} aria-hidden /> Bookings
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-overline text-ink-muted">Booking #{b.id}</p>
          <h1 className="text-h1 flex flex-wrap items-center gap-3">
            {b.memberName} <StatusBadge status={b.status} />
            {b.waitlist ? (
              <span className="text-small font-semibold text-ink-muted tabular">
                #{b.waitlist.position} of {b.waitlist.of} in line
              </span>
            ) : null}
          </h1>
          <p className="text-small text-ink-muted mt-1">
            {b.memberEmail} · membership {state === "expired" ? "expired" : "valid until"} {formatPlainDate(b.membershipExpiresOn)}
            {state !== "active" ? <StatusBadge status={state} className="ml-2" /> : null}
          </p>
        </div>
        <BookingActions
          bookingId={b.id}
          actions={b.actions}
          memberName={b.memberName}
          cancelNeedsReason={b.cancelNeedsReason}
          size="md"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-6">
          <Link href={`/sessions/${b.sessionId}`} className="lift flex items-center gap-4 rounded-md bg-surface-muted p-5 hover:bg-primary-tint/60">
            <DisciplineIconChip colorKey={b.colorKey} />
            <div>
              <p className="text-h3">{b.classTitle}</p>
              <p className="text-small text-ink-muted tabular">{formatSessionStart(b.startsAt)} · {b.durationMin} min</p>
            </div>
            <ArrowRight size={20} className="ml-auto text-ink-muted" aria-hidden />
          </Link>
          {!b.actions.length ? (
            <p className="text-small text-ink-muted">
              No status changes are possible right now: {b.status === "booked" ? "attendance can be marked once the session starts." : "this booking is final."}
            </p>
          ) : null}
          {b.publicToken ? (
            <Card className="bg-surface-muted shadow-none">
              <MemberLink token={b.publicToken} waitlisted={!!b.waitlist} />
            </Card>
          ) : null}
          {b.canAddNote ? (
            <Card className="bg-surface-muted shadow-none">
              <AddNote bookingId={b.id} />
            </Card>
          ) : null}
        </div>

        <section aria-labelledby="history">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="history" className="text-h2">History</h2>
            <span className="inline-flex items-center gap-1 text-caption text-ink-muted">
              <Lock size={14} aria-hidden /> Permanent record, can&apos;t be edited
            </span>
          </div>
          <ol className="relative ml-1.5 border-l-2 border-border">
            {b.timeline.map((e) => (
              <li key={e.id} className="relative pb-6 pl-6 last:pb-0">
                <span
                  aria-hidden
                  className={cn(
                    "absolute -left-[7px] top-1.5 h-3 w-3 rounded-full ring-4 ring-surface",
                    e.newStatus ? statusDot(e.newStatus) : "bg-ink-muted",
                  )}
                />
                {e.type === "created" ? (
                  <p className="flex flex-wrap items-center gap-2 text-small font-semibold">
                    Booking created as {e.newStatus ? <StatusBadge status={e.newStatus} /> : null}
                  </p>
                ) : e.type === "status_change" ? (
                  <p className="flex flex-wrap items-center gap-2 text-small font-semibold">
                    {e.oldStatus ? <StatusBadge status={e.oldStatus} /> : null}
                    <ArrowRight size={14} aria-label="to" />
                    {e.newStatus ? <StatusBadge status={e.newStatus} /> : null}
                  </p>
                ) : (
                  <p className="text-small font-semibold">Note</p>
                )}
                {e.note ? (
                  <blockquote className="mt-2 rounded-sm bg-surface-muted px-4 py-3 text-small">{e.note}</blockquote>
                ) : null}
                <p className="text-caption text-ink-muted mt-1 tabular">
                  {e.actorName ?? "System"} · {formatTimestamp(e.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
