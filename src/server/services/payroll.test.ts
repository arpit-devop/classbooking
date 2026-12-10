import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { studioInstant } from "@/lib/time";
import type { Actor } from "../actor";
import { clock } from "../clock";
import type { Db } from "../db";
import { sessionCoInstructors, sessions, users } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { payRateInput } from "../validation";
import { getPayroll, removePayRate, setPayRate } from "./payroll";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;
let admin: Actor;
const realNow = clock.now;
const month = "2026-03";

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
  const [u] = await db.insert(users).values({ email: "a@t.dev", name: "Ada", role: "admin", passwordHash: "x" }).returning();
  admin = { id: u.id, name: u.name, email: u.email, role: u.role };
  clock.now = () => studioInstant("2026-03-20", "12:00");
});
afterEach(() => {
  clock.now = realNow;
});
afterAll(async () => close?.());

async function taught(date: string, time: string, co = false) {
  const [s] = await db
    .insert(sessions)
    .values({ classId: f.cls.id, startsAt: studioInstant(date, time), durationMin: 60, capacity: 2, roomId: f.room.id, primaryInstructorId: f.ivy.id })
    .returning();
  if (co) await db.insert(sessionCoInstructors).values({ sessionId: s.id, instructorId: f.omar.id });
  return s;
}
const payOf = async (a: Actor, m = month) => (await getPayroll(db, admin, { month: m, instructorId: a.id })).totals;

describe("who sees pay", () => {
  beforeEach(async () => {
    await taught("2026-03-02", "10:00", true);
    await setPayRate(db, admin, f.ivy.id, { amount: 800, from: "2026-01-01" });
    await setPayRate(db, admin, f.omar.id, { amount: 500, from: "2026-01-01" });
  });

  it("shows the admin everyone and an instructor only themselves, even if they ask for another", async () => {
    expect((await getPayroll(db, admin, { month })).totals).toMatchObject({ sessions: 2, payPaise: 130_000 });
    const own = await getPayroll(db, f.ivy, { month, instructorId: f.omar.id });
    expect(own.totals.payPaise).toBe(80_000);
    expect(JSON.stringify(own)).not.toMatch(/Omar|50000/);
  });

  it("refuses staff, and lets only the admin change rates", async () => {
    await expect(getPayroll(db, f.staff, { month })).rejects.toMatchObject({ status: 403 });
    for (const a of [f.staff, f.ivy]) {
      await expect(setPayRate(db, a, f.ivy.id, { amount: 9999, from: "2026-01-01" })).rejects.toMatchObject({ status: 403 });
      await expect(removePayRate(db, a, f.ivy.id, "2026-01-01")).rejects.toMatchObject({ status: 403 });
    }
  });
});

describe("what counts", () => {
  it("pays the primary and the co-instructor their own rates", async () => {
    await taught("2026-03-02", "10:00", true);
    await taught("2026-03-03", "10:00");
    await setPayRate(db, admin, f.ivy.id, { amount: 812.5, from: "2026-01-01" });
    await setPayRate(db, admin, f.omar.id, { amount: 500, from: "2026-01-01" });
    expect(await payOf(f.ivy)).toMatchObject({ led: 2, coTaught: 0, minutes: 120, payPaise: 162_500 });
    expect(await payOf(f.omar)).toMatchObject({ led: 0, coTaught: 1, payPaise: 50_000 });
  });

  it("leaves out sessions that are still running or haven't happened", async () => {
    await setPayRate(db, admin, f.ivy.id, { amount: 100, from: "2026-01-01" });
    await taught("2026-03-20", "11:00"); // ends exactly now
    await taught("2026-03-20", "11:30"); // still running
    await taught("2026-03-25", "10:00");
    expect((await payOf(f.ivy)).sessions).toBe(1);
  });

  it("splits months at studio midnight, not UTC midnight", async () => {
    await taught("2026-03-01", "00:30"); // still February in UTC
    await taught("2026-02-28", "23:00");
    expect((await payOf(f.ivy)).sessions).toBe(1);
    expect((await payOf(f.ivy, "2026-02")).sessions).toBe(1);
  });
});

describe("rates over time", () => {
  it("applies a raise from its date and leaves earlier sessions alone", async () => {
    await taught("2026-03-09", "10:00");
    await taught("2026-03-10", "00:30"); // the day of the raise, 9 March in UTC
    await setPayRate(db, admin, f.ivy.id, { amount: 800, from: "2026-01-01" });
    await setPayRate(db, admin, f.ivy.id, { amount: 1000, from: "2026-03-10" });
    expect((await payOf(f.ivy)).payPaise).toBe(180_000);
    await setPayRate(db, admin, f.ivy.id, { amount: 900, from: "2026-03-10" }); // a correction
    expect((await payOf(f.ivy)).payPaise).toBe(170_000);
    await removePayRate(db, admin, f.ivy.id, "2026-03-10");
    expect((await payOf(f.ivy)).payPaise).toBe(160_000);
  });

  it("flags sessions with no rate rather than paying nothing silently", async () => {
    await taught("2026-03-02", "10:00");
    expect(await payOf(f.ivy)).toMatchObject({ sessions: 1, payPaise: 0, missingRate: 1 });
    await setPayRate(db, admin, f.ivy.id, { amount: 0, from: "2026-01-01" });
    expect((await payOf(f.ivy)).missingRate).toBe(0);
  });

  it("only takes instructors and sensible amounts", async () => {
    await expect(setPayRate(db, admin, f.staff.id, { amount: 1, from: "2026-01-01" })).rejects.toMatchObject({ status: 422 });
    await expect(setPayRate(db, admin, 9999, { amount: 1, from: "2026-01-01" })).rejects.toMatchObject({ status: 404 });
    const ok = (amount: unknown, from = "2026-01-01") => payRateInput.safeParse({ amount, from }).success;
    expect([ok(812.55), ok(0), ok(-1), ok(1.005), ok(""), ok(NaN), ok(100_001), ok(5, "2026-02-31")]).toEqual([
      true, true, false, false, false, false, false, false,
    ]);
  });
});
