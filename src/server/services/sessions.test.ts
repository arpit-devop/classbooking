import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, todayInStudio } from "@/lib/time";
import type { Db } from "../db";
import { bookings, rooms } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { createBooking } from "./bookings";
import { setClassArchived } from "./classes";
import {
  addCoInstructor,
  createSession,
  deleteSession,
  generateSessions,
  listSessions,
  splitArchived,
  updateSession,
} from "./sessions";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
});
afterAll(async () => close?.());

const day = addDays(todayInStudio(), 10);

describe("schedule conflicts", () => {
  it("rejects a session in the same room at an overlapping time", async () => {
    await createSession(db, f.staff, { classId: f.cls.id, date: day, time: "18:00", roomId: f.room.id, primaryInstructorId: f.ivy.id });
    await expect(
      createSession(db, f.staff, { classId: f.cls.id, date: day, time: "18:30", roomId: f.room.id, primaryInstructorId: f.omar.id }),
    ).rejects.toThrow(/Studio A already booked 18:00–19:00/);
    // Back-to-back is fine
    await createSession(db, f.staff, { classId: f.cls.id, date: day, time: "19:00", roomId: f.room.id, primaryInstructorId: f.omar.id });
  });

  it("counts co-instructor assignments as busy", async () => {
    const s = await createSession(db, f.staff, { classId: f.cls.id, date: day, time: "07:00", roomId: f.room.id, primaryInstructorId: f.ivy.id });
    await addCoInstructor(db, f.staff, s.id, f.omar.id);
    const [roomB] = await db.insert(rooms).values({ name: "Studio B" }).returning();
    const res = await generateSessions(db, f.staff, {
      classId: f.cls.id, primaryInstructorId: f.omar.id, roomId: roomB.id, weekdays: [1, 2, 3, 4, 5, 6, 7],
      time: "07:30", fromDate: day, toDate: day,
    });
    expect(res.created).toHaveLength(0);
    expect(res.skipped[0].reason).toBe("Omar Instructor already teaching 07:00–08:00 (Salsa)");
  });
});

describe("generateSessions", () => {
  it("creates matching weekdays and reports skipped clashes", async () => {
    const from = addDays(todayInStudio(), 7);
    const to = addDays(from, 13); // two full weeks
    await createSession(db, f.staff, { classId: f.cls.id, date: from, time: "18:00", roomId: f.room.id, primaryInstructorId: f.omar.id });
    const res = await generateSessions(db, f.staff, {
      classId: f.cls.id, primaryInstructorId: f.ivy.id, roomId: f.room.id,
      weekdays: [1, 2, 3, 4, 5, 6, 7], time: "18:00", fromDate: from, toDate: to,
    });
    expect(res.created).toHaveLength(13);
    expect(res.skipped).toHaveLength(1);
    expect(res.skipped[0]).toMatchObject({ date: from });
    expect(res.skipped[0].reason).toMatch(/Studio A already booked/);
  });

  it("is not available to instructors", async () => {
    await expect(
      generateSessions(db, f.ivy, { classId: f.cls.id, primaryInstructorId: f.ivy.id, roomId: f.room.id, weekdays: [1], time: "18:00", fromDate: day, toDate: day }),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("capacity and deletion", () => {
  it("rejects lowering capacity below booked, and promotes when raised", async () => {
    for (const m of f.m.slice(0, 4)) await createBooking(db, f.staff, { sessionId: f.session.id, memberId: m.id });
    await expect(updateSession(db, f.staff, f.session.id, { capacity: 1 })).rejects.toThrow(/can't go below the 2/);
    const res = await updateSession(db, f.staff, f.session.id, { capacity: 3 });
    expect(res.promoted.map((p) => p.memberName)).toEqual(["Chen"]);
  });

  it("refuses to delete a session that has bookings", async () => {
    await createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[0].id });
    await expect(deleteSession(db, f.staff, f.session.id)).rejects.toThrow(/can't be deleted/);
    expect(await db.select().from(bookings).where(eq(bookings.sessionId, f.session.id))).toHaveLength(1);
  });
});

describe("sessions of archived classes", () => {
  it("are left out by default but counted, and come back on request or on restore", async () => {
    const ids = (r: { visible: { id: number }[] }) => r.visible.map((s) => s.id);
    await setClassArchived(db, f.staff, f.cls.id, true);
    const rows = await listSessions(db, f.ivy, { mine: true });
    expect(ids(splitArchived(rows, false))).toEqual([]);
    expect(splitArchived(rows, false).archivedCount).toBe(1);
    expect(ids(splitArchived(rows, true))).toEqual([f.session.id]);

    await setClassArchived(db, f.staff, f.cls.id, false);
    const restored = splitArchived(await listSessions(db, f.ivy, { mine: true }), false);
    expect(ids(restored)).toEqual([f.session.id]);
    expect(restored.archivedCount).toBe(0);
  });
});

describe("instructor scoping", () => {
  it("shows an instructor only sessions they teach or co-teach", async () => {
    const other = await createSession(db, f.staff, { classId: f.cls.id, date: day, time: "10:00", roomId: f.room.id, primaryInstructorId: f.omar.id });
    expect((await listSessions(db, f.ivy, {})).map((s) => s.id)).toEqual([f.session.id]);
    await addCoInstructor(db, f.staff, other.id, f.ivy.id);
    expect((await listSessions(db, f.ivy, {})).map((s) => s.id).sort()).toEqual([f.session.id, other.id].sort());
  });
});
