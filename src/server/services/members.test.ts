import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { sessionCoInstructors, sessions } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { searchBookings } from "./booking-search";
import { createBooking } from "./bookings";
import { getDashboard } from "./dashboard";
import { listMembers, searchMembers } from "./members";
import { listSessions } from "./sessions";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeAll(async () => {
  ({ db, close } = await freshDb());
  f = await fixtures(db);
  await createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[0].id });
});
afterAll(async () => close?.());

describe("member search", () => {
  it("treats % and _ as ordinary characters in every search", async () => {
    for (const q of ["_", "%", "\\"]) {
      expect((await listMembers(db, f.staff, { q })).total).toBe(0);
      expect(await searchMembers(db, f.staff, q)).toEqual([]);
      expect((await searchBookings(db, f.staff, { q })).total).toBe(0);
    }
  });

  it("finds by part of a name or email, and lists everyone for a blank search", async () => {
    expect((await searchMembers(db, f.staff, "ASH")).map((m) => m.name)).toEqual(["Asha"]);
    expect((await listMembers(db, f.staff, { q: "asha@m" })).total).toBe(1);
    expect((await listMembers(db, f.staff, { q: "  " })).total).toBe(5);
  });
});

describe("what an instructor sees", () => {
  const seen = async (actor: typeof f.ivy) => [
    (await listSessions(db, actor)).length,
    (await listSessions(db, actor, { mine: true })).length,
    (await searchBookings(db, actor, {})).total,
    (await getDashboard(db, actor)).bookingsToday,
  ];

  it("is the same on lists, search and the dashboard: their own and co-taught sessions", async () => {
    expect(await seen(f.ivy)).toEqual([1, 1, 1, 1]);
    expect(await seen(f.omar)).toEqual([0, 0, 0, 0]);
    expect(await seen(f.staff)).toEqual([1, 0, 1, 1]);
    const [{ id }] = await db.select({ id: sessions.id }).from(sessions);
    await db.insert(sessionCoInstructors).values({ sessionId: id, instructorId: f.omar.id });
    expect(await seen(f.omar)).toEqual([1, 1, 1, 1]);
  });
});
