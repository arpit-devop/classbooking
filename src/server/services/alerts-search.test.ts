import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, todayInStudio } from "@/lib/time";
import type { Db } from "../db";
import { fixtures, freshDb } from "../test/db";
import { alertCount, dismissAlert, listAlerts } from "./alerts";
import { searchBookings } from "./booking-search";
import { createBooking } from "./bookings";
import { getDashboard } from "./dashboard";
import { updateMember } from "./members";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
});
afterAll(async () => close?.());

describe("membership alerts", () => {
  it("shows expired and soon-expiring members, and a dismissal sticks to the date", async () => {
    const asha = f.m[0];
    const today = todayInStudio();
    await updateMember(db, f.staff, asha.id, { membershipExpiresOn: addDays(today, 3) });
    expect((await listAlerts(db, f.staff)).map((a) => a.name)).toEqual(["Eve", "Asha"]);
    expect(await alertCount(db, f.staff)).toBe(2);

    await dismissAlert(db, f.staff, asha.id);
    expect(await alertCount(db, f.staff)).toBe(1);

    // Renewed far out: no alert. Then that later date comes close again: alert returns.
    await updateMember(db, f.staff, asha.id, { membershipExpiresOn: addDays(today, 60) });
    expect(await alertCount(db, f.staff)).toBe(1);
    await updateMember(db, f.staff, asha.id, { membershipExpiresOn: addDays(today, 5) });
    expect((await listAlerts(db, f.staff)).map((a) => a.name)).toContain("Asha");
  });

  it("is staff-only", async () => {
    await expect(listAlerts(db, f.ivy)).rejects.toMatchObject({ status: 403 });
    expect(await alertCount(db, f.ivy)).toBe(0);
  });
});

describe("searchBookings", () => {
  it("searches, filters, paginates and scopes on the server", async () => {
    for (const m of f.m.slice(0, 4)) await createBooking(db, f.staff, { sessionId: f.session.id, memberId: m.id });
    const all = await searchBookings(db, f.staff, { pageSize: 5 });
    expect(all.total).toBe(4);
    expect(all.statusCounts).toMatchObject({ booked: 2, waitlisted: 2 });

    const chen = await searchBookings(db, f.staff, { q: "CHEN" });
    expect(chen.items.map((i) => i.memberName)).toEqual(["Chen"]);

    const waiting = await searchBookings(db, f.staff, { status: "waitlisted", sort: "booked", dir: "asc" });
    expect(waiting.items.map((i) => i.memberName)).toEqual(["Chen", "Dara"]);

    const page2 = await searchBookings(db, f.staff, { pageSize: 5, page: 2 });
    expect(page2.items).toHaveLength(0);
    expect(page2.total).toBe(4);

    expect((await searchBookings(db, f.omar, {})).total).toBe(0);
    expect((await searchBookings(db, f.ivy, {})).total).toBe(4);
  });

  it("treats LIKE wildcards literally", async () => {
    await createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[0].id });
    expect((await searchBookings(db, f.staff, { q: "%" })).total).toBe(0);
  });
});

describe("dashboard", () => {
  it("returns headline numbers and 8 zero-filled weeks", async () => {
    for (const m of f.m.slice(0, 3)) await createBooking(db, f.staff, { sessionId: f.session.id, memberId: m.id });
    const d = await getDashboard(db, f.staff);
    expect(d.bookingsToday).toBe(3);
    expect(d.waitlistedMembers).toBe(1);
    expect(d.weekly).toHaveLength(8);
    expect(d.weekly.every((w) => w.attended === 0)).toBe(true);
    expect((await getDashboard(db, f.omar)).bookingsToday).toBe(0);
  });
});

describe("correlated subqueries in join-less lists", () => {
  it("counts per class and per member, not per some other row", async () => {
    const { listClasses } = await import("./classes");
    const { listMembers } = await import("./members");
    await createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[1].id });
    const [cls] = await listClasses(db);
    expect(cls).toMatchObject({ upcomingSessions: 1, totalSessions: 1, fillRate: 50 });
    const { items } = await listMembers(db, f.staff, {});
    expect(items.find((m) => m.name === "Bilal")?.activeBookings).toBe(1);
    expect(items.find((m) => m.name === "Asha")?.activeBookings).toBe(0);
  });
});
