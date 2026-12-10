import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, studioInstant, todayInStudio } from "@/lib/time";
import type { Db } from "../db";
import { bookingEvents, bookings, members, rooms, sessions } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { recurringBookingInput } from "../validation";
import { createBooking } from "./bookings";
import { createRecurringBookings } from "./recurring-bookings";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;
let ids: number[];
const day = addDays(todayInStudio(), 3);

/** The fixture class on the same weekday, at 18:30 studio time. */
async function add(week: number, over: Partial<typeof sessions.$inferInsert> = {}, time = "18:30") {
  const [s] = await db
    .insert(sessions)
    .values({
      classId: f.cls.id, startsAt: studioInstant(addDays(day, 7 * week), time), durationMin: 60, capacity: 1,
      roomId: f.room.id, primaryInstructorId: f.ivy.id, ...over,
    })
    .returning();
  return s.id;
}

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
  ids = [await add(0), await add(1), await add(2), await add(3)];
});
afterAll(async () => close?.());

const series = (weeks: number, member = f.m[0]) =>
  createRecurringBookings(db, f.staff, { sessionId: ids[0], memberId: member.id, weeks });
const outcomes = (r: Awaited<ReturnType<typeof series>>) => r.weeks.map((w) => w.outcome);

describe("weekly bookings", () => {
  it("books the same class each week, with history for every booking", async () => {
    const r = await series(3);
    expect(r.weeks.map((w) => w.sessionId)).toEqual(ids.slice(0, 3));
    expect(outcomes(r)).toEqual(["booked", "booked", "booked"]);
    const events = await db.select().from(bookingEvents);
    expect(events.map((e) => [e.type, e.actorUserId])).toEqual(Array(3).fill(["created", f.staff.id]));
  });

  it("waitlists full weeks, and skips booked and unscheduled ones with a reason", async () => {
    await createBooking(db, f.staff, { sessionId: ids[1], memberId: f.m[1].id });
    await createBooking(db, f.staff, { sessionId: ids[2], memberId: f.m[0].id });
    const r = await series(5);
    expect(outcomes(r)).toEqual(["booked", "waitlisted", "skipped", "booked", "skipped"]);
    expect(r.weeks[2].reason).toBe("Already booked");
    expect(r.weeks[4].reason).toMatch(/No session/);
  });

  it("stops at the end of the membership, counting its last day", async () => {
    await db.update(members).set({ membershipExpiresOn: addDays(day, 7) }).where(eq(members.id, f.m[0].id));
    const r = await series(4);
    expect(outcomes(r)).toEqual(["booked", "booked", "skipped", "skipped"]);
    expect(r.weeks[2].reason).toMatch(/Membership ends/);
  });

  it("books nothing when the first session can't be booked", async () => {
    await expect(series(3, f.m[4])).rejects.toThrow(/expired/);
    await createBooking(db, f.staff, { sessionId: ids[0], memberId: f.m[0].id });
    await expect(series(3)).rejects.toMatchObject({ status: 409 });
    expect(await db.select().from(bookings)).toHaveLength(1);
  });

  it("ignores other times, and stays with the same instructor when the class runs twice", async () => {
    await db.delete(sessions).where(eq(sessions.id, ids[1]));
    const [room] = await db.insert(rooms).values({ name: "Studio B" }).returning();
    await add(1, {}, "19:30");
    await add(1, { primaryInstructorId: f.omar.id });
    const ivys = await add(1, { roomId: room.id });
    expect((await series(2)).weeks[1].sessionId).toBe(ivys);
  });

  it("never overfills when two series race for the same weeks", async () => {
    await Promise.all([series(4, f.m[0]), series(4, f.m[1])]);
    const rows = await db.select().from(bookings);
    for (const id of ids) {
      expect(rows.filter((b) => b.sessionId === id).map((b) => b.status).sort()).toEqual(["booked", "waitlisted"]);
    }
  });

  it("is for staff only and limited to 12 weeks", async () => {
    await expect(
      createRecurringBookings(db, f.ivy, { sessionId: ids[0], memberId: f.m[0].id, weeks: 2 }),
    ).rejects.toMatchObject({ status: 403 });
    const ok = (weeks: number) => recurringBookingInput.safeParse({ sessionId: 1, memberId: 1, weeks }).success;
    expect([ok(1), ok(2), ok(12), ok(13), ok(2.5)]).toEqual([false, true, true, false, false]);
  });
});
