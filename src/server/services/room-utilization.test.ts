import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, isoWeekday, todayInStudio } from "@/lib/time";
import type { Db } from "../db";
import { rooms } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { cancelBooking, createBooking } from "./bookings";
import { getRoomUtilization } from "./room-utilization";
import { createSession } from "./sessions";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
});
afterAll(async () => close?.());

const day = addDays(todayInStudio(), 20);
const add = (time: string, durationMin: number) =>
  createSession(db, f.staff, {
    classId: f.cls.id, date: day, time, durationMin, roomId: f.room.id, primaryInstructorId: f.ivy.id,
  });

describe("getRoomUtilization", () => {
  it("adds up time and filled spots per room, including rooms nobody used", async () => {
    await db.insert(rooms).values({ name: "Studio B" });
    const s = await add("10:30", 60);
    await add("12:00", 180);
    const a = await createBooking(db, f.staff, { sessionId: s.id, memberId: f.m[0].id });
    await createBooking(db, f.staff, { sessionId: s.id, memberId: f.m[1].id });
    await cancelBooking(db, f.staff, a.booking.id); // a cancelled booking doesn't fill a spot

    const u = await getRoomUtilization(db, f.staff, { from: day, to: day });
    // 4 of 16 open hours; 1 of 4 spots
    expect(u.rooms[0]).toMatchObject({ name: "Studio A", sessions: 2, hours: 4, inUsePct: 25, taken: 1, seats: 4, filledPct: 25 });
    expect(u.rooms[1]).toMatchObject({ name: "Studio B", sessions: 0, hours: 0, inUsePct: 0, filledPct: null });
    expect(u.totals).toMatchObject({ sessions: 2, hours: 4, inUsePct: 13, filledPct: 25 });

    // 10:30-11:30 is half of each of two hours, in one of the two rooms.
    const hours = u.week[isoWeekday(day) - 1].hours;
    const at = (h: number) => hours.find((x) => x.hour === h)!.pct;
    expect([9, 10, 11, 12, 14, 15].map(at)).toEqual([0, 25, 25, 50, 50, 0]);
  });

  it("counts only the part inside opening hours towards time in use", async () => {
    await add("05:00", 120);
    const u = await getRoomUtilization(db, f.staff, { from: day, to: day });
    expect(u.rooms[0]).toMatchObject({ hours: 2, inUsePct: 6 }); // 1 of 16 hours
  });

  it("includes both end dates and nothing outside them", async () => {
    await add("21:00", 60);
    const count = async (from: string, to: string) =>
      (await getRoomUtilization(db, f.staff, { from, to })).totals.sessions;
    expect(await count(addDays(day, -1), day)).toBe(1);
    expect(await count(day, addDays(day, 1))).toBe(1);
    expect(await count(addDays(day, 1), addDays(day, 2))).toBe(0);
    expect(await count(addDays(day, -2), addDays(day, -1))).toBe(0);
  });

  it("is staff only and rejects bad ranges", async () => {
    await expect(getRoomUtilization(db, f.ivy, { from: day, to: day })).rejects.toMatchObject({ status: 403 });
    await expect(getRoomUtilization(db, f.staff, { from: day, to: addDays(day, -1) })).rejects.toMatchObject({ status: 400 });
    await expect(getRoomUtilization(db, f.staff, { from: day, to: addDays(day, 400) })).rejects.toMatchObject({ status: 400 });
  });
});
