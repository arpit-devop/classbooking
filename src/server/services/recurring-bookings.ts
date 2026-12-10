import { and, eq, inArray } from "drizzle-orm";
import { addDays, formatPlainDate, studioDate, studioInstant, studioTime } from "@/lib/time";
import { assertStaff, type Actor } from "../actor";
import type { DbOrTx } from "../db";
import { members, sessions } from "../db/schema";
import { isMembershipExpired } from "../domain/booking-rules";
import { AppError, notFound } from "../errors";
import { createBooking } from "./bookings";

export const MAX_WEEKS = 12;

export type WeekOutcome = {
  date: string;
  sessionId: number | null;
  bookingId: number | null;
  outcome: "booked" | "waitlisted" | "skipped";
  /** Why the week was skipped. */
  reason?: string;
};

/**
 * Book a member into this session and the same class at the same studio time
 * in the weeks after it. Each week goes through createBooking, so capacity,
 * waitlist and duplicate rules are exactly the ones for a single booking.
 *
 * If the first session can't be booked, nothing is. A later week that can't be
 * is skipped with its reason, and the rest go ahead. Later weeks also stop at
 * the end of the membership: nobody picked those dates one by one, so the app
 * shouldn't quietly book past it.
 */
export async function createRecurringBookings(
  db: DbOrTx,
  actor: Actor,
  input: { sessionId: number; memberId: number; weeks: number },
): Promise<{ memberName: string; weeks: WeekOutcome[] }> {
  assertStaff(actor, "create bookings");
  const { sessionId, memberId } = input;
  // One transaction, with a savepoint per week: an unexpected failure leaves no
  // half-made series. Sessions are locked in date order, so two series can't deadlock.
  return db.transaction(async (tx) => {
    const [first] = await tx.select().from(sessions).where(eq(sessions.id, sessionId));
    if (!first) throw notFound("Session not found.");
    const { booking, memberName } = await createBooking(tx, actor, { sessionId, memberId });
    const [member] = await tx.select().from(members).where(eq(members.id, memberId));

    const day = studioDate(first.startsAt);
    const time = studioTime(first.startsAt);
    const result: WeekOutcome[] = [{ date: day, sessionId, bookingId: booking.id, outcome: placed(booking.status) }];

    const dates = Array.from({ length: input.weeks - 1 }, (_, i) => addDays(day, 7 * (i + 1)));
    const candidates = dates.length
      ? await tx
          .select()
          .from(sessions)
          .where(and(eq(sessions.classId, first.classId), inArray(sessions.startsAt, dates.map((d) => studioInstant(d, time)))))
          .orderBy(sessions.id)
      : [];

    for (const date of dates) {
      const at = studioInstant(date, time).getTime();
      const thatWeek = candidates.filter((s) => s.startsAt.getTime() === at);
      // The class can run twice at once; stay with the same instructor, or else the same room.
      const next =
        thatWeek.find((s) => s.primaryInstructorId === first.primaryInstructorId) ??
        thatWeek.find((s) => s.roomId === first.roomId) ??
        thatWeek[0];
      const skip = (reason: string) =>
        result.push({ date, sessionId: next?.id ?? null, bookingId: null, outcome: "skipped", reason });

      if (!next) {
        skip("No session scheduled at this time");
        continue;
      }
      if (isMembershipExpired(member.membershipExpiresOn, date)) {
        skip(`Membership ends on ${formatPlainDate(member.membershipExpiresOn)}`);
        continue;
      }
      try {
        const made = await createBooking(tx, actor, { sessionId: next.id, memberId });
        result.push({ date, sessionId: next.id, bookingId: made.booking.id, outcome: placed(made.booking.status) });
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        skip(e.status === 409 ? "Already booked" : e.message);
      }
    }
    return { memberName, weeks: result };
  });
}

const placed = (status: string) => (status === "waitlisted" ? "waitlisted" : "booked");
