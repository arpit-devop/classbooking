/**
 * Everything a visitor without an account can read. These are the only services
 * that take no actor, so each query names its columns one by one: nothing about
 * members is selected for the schedule, and a booking link shows only its own
 * booking.
 */
import { and, asc, eq, gt, gte, isNull, lt, sql } from "drizzle-orm";
import { todayInStudio } from "@/lib/time";
import { clock } from "../clock";
import type { DbOrTx } from "../db";
import { bookings, classes, members, rooms, sessions, users } from "../db/schema";
import { isMembershipExpired } from "../domain/booking-rules";
import { notFound } from "../errors";
import { waitlistPositions } from "./waitlist";

/** Upcoming sessions of active classes that start in [from, to). */
export async function getPublicSchedule(db: DbOrTx, range: { from: Date; to: Date }) {
  const rows = await db
    .select({
      id: sessions.id,
      startsAt: sessions.startsAt,
      durationMin: sessions.durationMin,
      capacity: sessions.capacity,
      classTitle: classes.title,
      description: classes.description,
      discipline: classes.discipline,
      colorKey: classes.colorKey,
      roomName: rooms.name,
      instructorName: users.name,
      booked: sql<number>`(select count(*)::int from bookings b
        where b.session_id = ${sessions.id} and b.status = 'booked')`,
    })
    .from(sessions)
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .innerJoin(rooms, eq(rooms.id, sessions.roomId))
    .innerJoin(users, eq(users.id, sessions.primaryInstructorId))
    .where(
      and(
        isNull(classes.archivedAt),
        gt(sessions.startsAt, clock.now()),
        gte(sessions.startsAt, range.from),
        lt(sessions.startsAt, range.to),
      ),
    )
    .orderBy(asc(sessions.startsAt), asc(classes.title));
  return rows.map(({ booked, capacity, ...s }) => ({ ...s, spotsLeft: Math.max(0, capacity - booked) }));
}

export type PublicSession = Awaited<ReturnType<typeof getPublicSchedule>>[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One booking, for the member holding its private link. Shows a first name but
 * no surname, email or staff notes, since links get forwarded.
 */
export async function getBookingByToken(db: DbOrTx, token: string) {
  if (!UUID.test(token)) throw notFound("Booking not found.");
  const [row] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      sessionId: sessions.id,
      startsAt: sessions.startsAt,
      durationMin: sessions.durationMin,
      classTitle: classes.title,
      colorKey: classes.colorKey,
      roomName: rooms.name,
      instructorName: users.name,
      memberName: members.name,
      expiresOn: members.membershipExpiresOn,
    })
    .from(bookings)
    .innerJoin(sessions, eq(sessions.id, bookings.sessionId))
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .innerJoin(rooms, eq(rooms.id, sessions.roomId))
    .innerJoin(users, eq(users.id, sessions.primaryInstructorId))
    .innerJoin(members, eq(members.id, bookings.memberId))
    .where(eq(bookings.publicToken, token));
  if (!row) throw notFound("Booking not found.");

  const { id, sessionId, memberName, expiresOn, ...visible } = row;
  const started = row.startsAt.getTime() <= clock.now().getTime();
  const waiting = row.status === "waitlisted" && !started;
  return {
    ...visible,
    firstName: memberName.trim().split(/\s+/)[0],
    started,
    waitlist: waiting ? ((await waitlistPositions(db, sessionId)).get(id) ?? null) : null,
    /** Promotion skips expired memberships, so a waiting member needs to know. */
    membershipExpired: waiting && isMembershipExpired(expiresOn, todayInStudio(clock.now())),
  };
}
