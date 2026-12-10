import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clock } from "../clock";
import type { Db } from "../db";
import { bookingEvents, bookings } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import {
  addBookingNote,
  cancelBooking,
  createBooking,
  getBookingDetail,
  settleBooking,
} from "./bookings";

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
  clock.now = () => new Date();
});
afterAll(async () => close?.());

const book = (i: number) => createBooking(db, f.staff, { sessionId: f.session.id, memberId: f.m[i].id });

describe("createBooking", () => {
  it("books until capacity, then waitlists", async () => {
    expect((await book(0)).booking.status).toBe("booked");
    expect((await book(1)).booking.status).toBe("booked");
    expect((await book(2)).booking.status).toBe("waitlisted");
  });

  it("rejects expired members with the expiry date", async () => {
    await expect(book(4)).rejects.toThrow(/membership expired on 1 Jan 2020/);
  });

  it("rejects a second live booking for the same member", async () => {
    await book(0);
    await expect(book(0)).rejects.toThrow(/already has a Booked booking/);
  });

  it("refuses instructors", async () => {
    await expect(
      createBooking(db, f.ivy, { sessionId: f.session.id, memberId: f.m[0].id }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("never overbooks under concurrent requests for the last spot", async () => {
    await book(0); // one spot left
    const results = await Promise.all([book(1), book(2), book(3)]);
    const statuses = results.map((r) => r.booking.status).sort();
    expect(statuses).toEqual(["booked", "waitlisted", "waitlisted"]);
  });
});

describe("cancel and promote", () => {
  it("promotes the earliest waitlisted booking when a booked one is cancelled", async () => {
    const a = await book(0);
    await book(1);
    const c = await book(2);
    await book(3);
    const res = await cancelBooking(db, f.staff, a.booking.id);
    expect(res.promoted).toEqual([{ bookingId: c.booking.id, memberName: "Chen" }]);
    const [row] = await db.select().from(bookings).where(eq(bookings.id, c.booking.id));
    expect(row.status).toBe("booked");
  });

  it("does not promote when a waitlisted booking is cancelled", async () => {
    await book(0);
    await book(1);
    const c = await book(2);
    const res = await cancelBooking(db, f.staff, c.booking.id);
    expect(res.promoted).toEqual([]);
  });

  it("skips waitlisted members whose membership has since expired", async () => {
    const a = await book(0);
    await book(1);
    const c = await book(2);
    const d = await book(3);
    await db.execute(sql`update members set membership_expires_on = '2020-01-01' where id = ${f.m[2].id}`);
    const res = await cancelBooking(db, f.staff, a.booking.id);
    expect(res.promoted.map((p) => p.bookingId)).toEqual([d.booking.id]);
    const detail = await getBookingDetail(db, f.staff, c.booking.id);
    expect(detail.status).toBe("waitlisted");
    expect(detail.timeline.at(-1)?.note).toMatch(/Skipped for promotion/);
  });

  it("rejects cancelling twice", async () => {
    const a = await book(0);
    await cancelBooking(db, f.staff, a.booking.id);
    await expect(cancelBooking(db, f.staff, a.booking.id)).rejects.toThrow(/already Cancelled/);
  });
});

describe("cancelling after the session started", () => {
  it("needs a reason, records it, and promotes nobody", async () => {
    const a = await book(0);
    await book(1);
    const c = await book(2); // waitlisted
    clock.now = () => new Date(Date.now() + 3 * 86_400_000);

    await expect(cancelBooking(db, f.staff, a.booking.id)).rejects.toMatchObject({ status: 422 });
    await expect(cancelBooking(db, f.staff, a.booking.id, "  ")).rejects.toThrow(/needs a reason/);
    expect((await getBookingDetail(db, f.staff, a.booking.id)).status).toBe("booked");

    const res = await cancelBooking(db, f.staff, a.booking.id, " Called ahead ");
    expect(res.promoted).toEqual([]);
    const detail = await getBookingDetail(db, f.staff, a.booking.id);
    expect(detail.status).toBe("cancelled");
    expect(detail.timeline.at(-1)).toMatchObject({
      oldStatus: "booked", newStatus: "cancelled", note: "Called ahead", actorName: "Sam Staff",
    });
    expect((await getBookingDetail(db, f.staff, c.booking.id)).status).toBe("waitlisted");
  });

  it("stays staff-only, even for the session's own instructor", async () => {
    const a = await book(0);
    clock.now = () => new Date(Date.now() + 3 * 86_400_000);
    await expect(cancelBooking(db, f.ivy, a.booking.id, "Called ahead")).rejects.toMatchObject({ status: 403 });
    expect((await getBookingDetail(db, f.ivy, a.booking.id)).actions).toEqual(["attended", "no_show"]);
  });
});

describe("settle", () => {
  it("only after the session starts, and instructors on the session may do it", async () => {
    const a = await book(0);
    await expect(settleBooking(db, f.ivy, a.booking.id, "attended")).rejects.toThrow(/before the session starts/);
    clock.now = () => new Date(Date.now() + 3 * 86_400_000);
    await expect(settleBooking(db, f.omar, a.booking.id, "attended")).rejects.toMatchObject({ status: 403 });
    await settleBooking(db, f.ivy, a.booking.id, "attended");
    await expect(settleBooking(db, f.staff, a.booking.id, "no_show")).rejects.toThrow(/already settled/);
    await expect(cancelBooking(db, f.staff, a.booking.id)).rejects.toThrow(/already settled/);
  });
});

describe("history", () => {
  it("records every change with old/new status and actor, and cannot be edited", async () => {
    const a = await book(0);
    await addBookingNote(db, f.staff, a.booking.id, "Called to confirm");
    await cancelBooking(db, f.staff, a.booking.id);
    const d = await getBookingDetail(db, f.staff, a.booking.id);
    expect(d.timeline.map((e) => [e.type, e.oldStatus, e.newStatus])).toEqual([
      ["created", null, "booked"],
      ["note", null, null],
      ["status_change", "booked", "cancelled"],
    ]);
    expect(d.timeline[2].actorName).toBe("Sam Staff");
    const appendOnly = { cause: expect.objectContaining({ message: expect.stringMatching(/append-only/) }) };
    await expect(db.update(bookingEvents).set({ note: "edited" })).rejects.toMatchObject(appendOnly);
    await expect(db.delete(bookingEvents)).rejects.toMatchObject(appendOnly);
  });
});
