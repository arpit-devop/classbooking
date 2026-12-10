import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { formatPlainDate, formatSessionStart, todayInStudio } from "@/lib/time";
import { assertStaff, type Actor } from "../actor";
import type { DbOrTx, Tx } from "../db";
import {
  bookingEvents,
  bookings,
  classes,
  members,
  sessions,
  users,
  type BookingStatus,
} from "../db/schema";
import {
  allowedTransitions,
  cancelNeedsReason,
  cancelReasonError,
  isMembershipExpired,
  STATUS_LABEL,
  transitionError,
  type ManualTarget,
  type TransitionContext,
} from "../domain/booking-rules";
import { conflict, isUniqueViolation, notFound, unprocessable } from "../errors";
import { clock } from "../clock";
import { assertCanSeeSession } from "./access";
import { waitlistOrder, waitlistPositions } from "./waitlist";

type LockedSession = typeof sessions.$inferSelect;

/**
 * Lock the session row for the rest of the transaction. Every operation that
 * changes how many spots are taken (book, cancel, promote, capacity edit) goes
 * through this lock, so two requests for the last spot are serialised: the
 * second one sees the first one's booking and is waitlisted.
 */
export async function lockSession(tx: Tx, sessionId: number): Promise<LockedSession> {
  const [s] = await tx.select().from(sessions).where(eq(sessions.id, sessionId)).for("update");
  if (!s) throw notFound("Session not found.");
  return s;
}

export function sessionContext(s: { startsAt: Date }): TransitionContext {
  return {
    sessionStarted: s.startsAt.getTime() <= clock.now().getTime(),
    sessionStartLabel: formatSessionStart(s.startsAt),
  };
}

async function bookedCount(tx: Tx, sessionId: number) {
  const [{ n }] = await tx
    .select({ n: count() })
    .from(bookings)
    .where(and(eq(bookings.sessionId, sessionId), eq(bookings.status, "booked")));
  return n;
}

async function recordStatusChange(
  tx: Tx,
  bookingId: number,
  from: BookingStatus,
  to: BookingStatus,
  actorId: number | null,
  note?: string,
) {
  await tx
    .update(bookings)
    .set({ status: to, updatedAt: new Date() })
    .where(eq(bookings.id, bookingId));
  await tx.insert(bookingEvents).values({
    bookingId,
    type: "status_change",
    oldStatus: from,
    newStatus: to,
    actorUserId: actorId,
    note,
  });
}

export type Promotion = { bookingId: number; memberName: string };

/**
 * Fill free spots on a (locked) session from its waitlist, earliest first.
 * Members whose membership has expired are skipped and stay waitlisted; the
 * skip is written to their booking's history so staff can see why.
 */
export async function promoteFromWaitlist(
  tx: Tx,
  session: LockedSession,
  actor: Actor,
  reason: string,
): Promise<Promotion[]> {
  if (sessionContext(session).sessionStarted) return [];
  let free = session.capacity - (await bookedCount(tx, session.id));
  if (free <= 0) return [];

  const waitlist = await tx
    .select({ id: bookings.id, memberName: members.name, expiresOn: members.membershipExpiresOn })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .where(and(eq(bookings.sessionId, session.id), eq(bookings.status, "waitlisted")))
    .orderBy(...waitlistOrder);

  const today = todayInStudio(clock.now());
  const promoted: Promotion[] = [];
  for (const w of waitlist) {
    if (free <= 0) break;
    if (isMembershipExpired(w.expiresOn, today)) {
      await tx.insert(bookingEvents).values({
        bookingId: w.id,
        type: "note",
        actorUserId: actor.id,
        note: `Skipped for promotion: membership expired on ${formatPlainDate(w.expiresOn)}.`,
      });
      continue;
    }
    await recordStatusChange(tx, w.id, "waitlisted", "booked", actor.id, `Promoted from waitlist: ${reason}`);
    promoted.push({ bookingId: w.id, memberName: w.memberName });
    free--;
  }
  return promoted;
}

export async function createBooking(
  db: DbOrTx,
  actor: Actor,
  input: { sessionId: number; memberId: number },
) {
  assertStaff(actor, "create bookings");
  try {
    return await db.transaction(async (tx) => {
      const session = await lockSession(tx, input.sessionId);
      if (sessionContext(session).sessionStarted) {
        throw unprocessable(
          `Can't book: this session already started (${formatSessionStart(session.startsAt)}).`,
        );
      }

      const [member] = await tx.select().from(members).where(eq(members.id, input.memberId));
      if (!member) throw notFound("Member not found.");
      if (isMembershipExpired(member.membershipExpiresOn, todayInStudio(clock.now()))) {
        throw unprocessable(
          `Can't book: ${member.name}'s membership expired on ${formatPlainDate(member.membershipExpiresOn)}. Renew it before booking.`,
        );
      }

      const [existing] = await tx
        .select({ status: bookings.status })
        .from(bookings)
        .where(
          and(
            eq(bookings.sessionId, session.id),
            eq(bookings.memberId, member.id),
            ne(bookings.status, "cancelled"),
          ),
        );
      if (existing) {
        throw conflict(
          `${member.name} already has a ${STATUS_LABEL[existing.status]} booking for this session.`,
        );
      }

      const status: BookingStatus =
        (await bookedCount(tx, session.id)) < session.capacity ? "booked" : "waitlisted";
      const [booking] = await tx
        .insert(bookings)
        .values({ sessionId: session.id, memberId: member.id, status, createdById: actor.id })
        .returning();
      await tx.insert(bookingEvents).values({
        bookingId: booking.id,
        type: "created",
        newStatus: status,
        actorUserId: actor.id,
      });
      return { booking, memberName: member.name };
    });
  } catch (err) {
    // Backstop for the partial unique index if two requests race on the same member.
    if (isUniqueViolation(err)) throw conflict("This member already has a booking for this session.");
    throw err;
  }
}

/** Load a booking and lock its session, checking the actor may act on it. */
async function loadForChange(tx: Tx, actor: Actor, bookingId: number) {
  const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!b) throw notFound("Booking not found.");
  await assertCanSeeSession(tx, actor, b.sessionId);
  const session = await lockSession(tx, b.sessionId);
  // Re-read under the lock: the status may have changed while we waited.
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId));
  const [member] = await tx.select().from(members).where(eq(members.id, booking.memberId));
  return { booking, session, member };
}

/**
 * Cancel a booking (staff only). Before the session starts this frees the spot
 * for the waitlist. Afterwards a reason is required, it is kept in the history,
 * and nobody is promoted into a session that is already under way.
 */
export async function cancelBooking(db: DbOrTx, actor: Actor, bookingId: number, note?: string) {
  assertStaff(actor, "cancel bookings");
  return db.transaction(async (tx) => {
    const { booking, session, member } = await loadForChange(tx, actor, bookingId);
    const ctx = sessionContext(session);
    const error =
      transitionError(booking.status, "cancelled", ctx) ?? cancelReasonError(booking.status, note, ctx);
    if (error) throw unprocessable(error);

    await recordStatusChange(tx, booking.id, booking.status, "cancelled", actor.id, note?.trim() || undefined);
    const promoted =
      booking.status === "booked"
        ? await promoteFromWaitlist(tx, session, actor, `${member.name} cancelled.`)
        : [];
    return { bookingId: booking.id, memberName: member.name, promoted };
  });
}

export async function settleBooking(
  db: DbOrTx,
  actor: Actor,
  bookingId: number,
  outcome: Extract<ManualTarget, "attended" | "no_show">,
) {
  return db.transaction(async (tx) => {
    // Instructors may settle bookings on their own sessions; loadForChange checks that.
    const { booking, session, member } = await loadForChange(tx, actor, bookingId);
    const error = transitionError(booking.status, outcome, sessionContext(session));
    if (error) throw unprocessable(error);
    await recordStatusChange(tx, booking.id, booking.status, outcome, actor.id);
    return { bookingId: booking.id, memberName: member.name, status: outcome };
  });
}

export async function addBookingNote(db: DbOrTx, actor: Actor, bookingId: number, note: string) {
  assertStaff(actor, "add notes to bookings");
  const text = note.trim();
  if (!text) throw unprocessable("Write a note before saving.");
  const [b] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.id, bookingId));
  if (!b) throw notFound("Booking not found.");
  const [event] = await db
    .insert(bookingEvents)
    .values({ bookingId, type: "note", note: text, actorUserId: actor.id })
    .returning();
  return event;
}

/** A booking with its full timeline and the actions this actor may take now. */
export async function getBookingDetail(db: DbOrTx, actor: Actor, bookingId: number) {
  const [row] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      createdAt: bookings.createdAt,
      sessionId: sessions.id,
      startsAt: sessions.startsAt,
      durationMin: sessions.durationMin,
      capacity: sessions.capacity,
      classId: classes.id,
      classTitle: classes.title,
      colorKey: classes.colorKey,
      publicToken: bookings.publicToken,
      memberId: members.id,
      memberName: members.name,
      memberEmail: members.email,
      membershipExpiresOn: members.membershipExpiresOn,
    })
    .from(bookings)
    .innerJoin(sessions, eq(sessions.id, bookings.sessionId))
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .innerJoin(members, eq(members.id, bookings.memberId))
    .where(eq(bookings.id, bookingId));
  if (!row) throw notFound("Booking not found.");
  await assertCanSeeSession(db, actor, row.sessionId);

  const timeline = await db
    .select({
      id: bookingEvents.id,
      type: bookingEvents.type,
      oldStatus: bookingEvents.oldStatus,
      newStatus: bookingEvents.newStatus,
      note: bookingEvents.note,
      createdAt: bookingEvents.createdAt,
      actorName: users.name,
    })
    .from(bookingEvents)
    .leftJoin(users, eq(users.id, bookingEvents.actorUserId))
    .where(eq(bookingEvents.bookingId, bookingId))
    .orderBy(asc(bookingEvents.createdAt), asc(bookingEvents.id));

  const ctx = sessionContext(row);
  const actions = allowedTransitions(row.status, ctx).filter(
    (t) => actor.role === "staff" || t !== "cancelled",
  );
  const waiting = row.status === "waitlisted" && !ctx.sessionStarted;
  const { publicToken, ...visible } = row;
  return {
    ...visible,
    // The member's private link is for staff to hand out, so instructors don't get it.
    publicToken: actor.role === "staff" ? publicToken : null,
    waitlist: waiting ? ((await waitlistPositions(db, row.sessionId)).get(row.id) ?? null) : null,
    timeline,
    actions,
    cancelNeedsReason: cancelNeedsReason(row.status, ctx),
    canAddNote: actor.role === "staff",
  };
}

/** Bookings on one session, for the session page and CSV export. */
export async function listSessionBookings(db: DbOrTx, actor: Actor, sessionId: number) {
  await assertCanSeeSession(db, actor, sessionId);
  return db
    .select({
      id: bookings.id,
      status: bookings.status,
      createdAt: bookings.createdAt,
      memberId: members.id,
      memberName: members.name,
      memberEmail: members.email,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .where(eq(bookings.sessionId, sessionId))
    .orderBy(
      sql`case ${bookings.status} when 'booked' then 0 when 'attended' then 0 when 'no_show' then 0 when 'waitlisted' then 1 else 2 end`,
      asc(bookings.createdAt),
      asc(bookings.id),
    );
}

