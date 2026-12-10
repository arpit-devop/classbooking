import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clock } from "../clock";
import type { Db } from "../db";
import { fixtures, freshDb } from "../test/db";
import { cancelBooking, createBooking, getBookingDetail } from "./bookings";
import { setClassArchived } from "./classes";
import { getBookingByToken, getPublicSchedule } from "./public";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db); // one session, capacity 2, starting in two days
  clock.now = () => new Date();
});
afterAll(async () => close?.());

const book = async (i: number) =>
  (await createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[i].id })).booking;
const afterStart = () => {
  clock.now = () => new Date(Date.now() + 3 * 86_400_000);
};

describe("public schedule", () => {
  const list = () =>
    getPublicSchedule(db, { from: new Date(Date.now() - 86_400_000), to: new Date(Date.now() + 7 * 86_400_000) });

  it("shows spots left and nothing about members", async () => {
    await book(0);
    const [s] = await list();
    expect(s.spotsLeft).toBe(1);
    expect(Object.keys(s).sort()).toEqual([
      "classTitle", "colorKey", "description", "discipline", "durationMin", "id", "instructorName", "roomName",
      "spotsLeft", "startsAt",
    ]);
    await book(1);
    await book(2); // waitlisted: spots must not go below zero
    expect((await list())[0].spotsLeft).toBe(0);
  });

  it("hides archived classes and sessions that have started", async () => {
    await setClassArchived(db, f.staff, f.cls.id, true);
    expect(await list()).toEqual([]);
    await setClassArchived(db, f.staff, f.cls.id, false);
    expect(await list()).toHaveLength(1);
    afterStart();
    expect(await list()).toEqual([]);
  });
});

describe("a member's booking link", () => {
  it("shows the place in line, in promotion order, and moves up when someone ahead leaves", async () => {
    const a = await book(0);
    await book(1);
    const c = await book(2);
    const d = await book(3);
    const place = async (token: string) => (await getBookingByToken(db, token)).waitlist;
    expect(await place(c.publicToken)).toEqual({ position: 1, of: 2 });
    expect(await place(d.publicToken)).toEqual({ position: 2, of: 2 });
    expect((await getBookingDetail(db, f.staff, d.id)).waitlist).toEqual({ position: 2, of: 2 });

    await cancelBooking(db, f.staff, a.id); // promotes c
    expect(await getBookingByToken(db, c.publicToken)).toMatchObject({ status: "booked", waitlist: null });
    expect(await place(d.publicToken)).toEqual({ position: 1, of: 1 });
  });

  it("shows no place in line once the session has started", async () => {
    await book(0);
    await book(1);
    const c = await book(2);
    afterStart();
    expect(await getBookingByToken(db, c.publicToken)).toMatchObject({ status: "waitlisted", started: true, waitlist: null });
  });

  it("warns a waiting member whose membership has expired", async () => {
    await book(0);
    await book(1);
    const c = await book(2);
    expect((await getBookingByToken(db, c.publicToken)).membershipExpired).toBe(false);
    await db.execute(sql`update members set membership_expires_on = '2020-01-01' where id = ${f.m[2].id}`);
    expect((await getBookingByToken(db, c.publicToken)).membershipExpired).toBe(true);
  });

  it("gives away only a first name, and only for a real token", async () => {
    await db.execute(sql`update members set name = 'Asha Verma' where id = ${f.m[0].id}`);
    const a = await book(0);
    const b = await getBookingByToken(db, a.publicToken);
    expect(b.firstName).toBe("Asha");
    expect(Object.keys(b).sort()).toEqual([
      "classTitle", "colorKey", "durationMin", "firstName", "instructorName", "membershipExpired", "roomName",
      "started", "startsAt", "status", "waitlist",
    ]);
    for (const bad of ["1", String(a.id), "' or 1=1", "00000000-0000-4000-8000-000000000000"]) {
      await expect(getBookingByToken(db, bad)).rejects.toMatchObject({ status: 404 });
    }
  });

  it("is different for every booking, and handed to staff but not instructors", async () => {
    const a = await book(0);
    const b = await book(1);
    expect(a.publicToken).not.toBe(b.publicToken);
    expect((await getBookingDetail(db, f.staff, a.id)).publicToken).toBe(a.publicToken);
    expect((await getBookingDetail(db, f.ivy, a.id)).publicToken).toBeNull();
  });
});
