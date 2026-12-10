import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, todayInStudio } from "@/lib/time";
import type { Actor } from "../actor";
import type { Db } from "../db";
import { users } from "../db/schema";
import { fixtures, freshDb } from "../test/db";
import { accountInput } from "../validation";
import { createAccount, listAccounts, resetPassword, setAccountActive, updateAccount } from "./accounts";
import { cancelBooking, createBooking } from "./bookings";
import { addCoInstructor, createSession, listInstructors, listSessions, updateSession } from "./sessions";

// auth.ts is server-only and reads cookies; neither matters to login and token checks.
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
const { actorFromToken, login } = await import("../auth");

let db: Db;
let close: () => Promise<void>;
let f: Awaited<ReturnType<typeof fixtures>>;
let admin: Actor;

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  f = await fixtures(db);
  const [u] = await db
    .insert(users)
    .values({ email: "admin@t.dev", name: "Ada Admin", role: "admin", passwordHash: "x" })
    .returning();
  admin = { id: u.id, name: u.name, email: u.email, role: u.role };
});
afterAll(async () => close?.());

const nina = { name: "Nina New", email: " Nina@T.dev ", role: "staff" as const, password: "first-password" };
const day = addDays(todayInStudio(), 10);

describe("who may manage accounts", () => {
  it("refuses staff and instructors everywhere", async () => {
    for (const actor of [f.staff, f.ivy]) {
      const no = { status: 403 };
      await expect(listAccounts(db, actor)).rejects.toMatchObject(no);
      await expect(createAccount(db, actor, nina)).rejects.toMatchObject(no);
      await expect(updateAccount(db, actor, f.omar.id, { name: "X" })).rejects.toMatchObject(no);
      await expect(resetPassword(db, actor, f.omar.id, "another-password")).rejects.toMatchObject(no);
      await expect(setAccountActive(db, actor, f.omar.id, false)).rejects.toMatchObject(no);
    }
  });

  it("lets an admin do what staff do, across every session", async () => {
    const { booking } = await createBooking(db, admin, { sessionId: f.session.id, memberId: f.m[0].id });
    await cancelBooking(db, admin, booking.id);
    expect(await listSessions(db, admin)).toHaveLength(1);
  });

  it("keeps admin accounts out of reach, even from an admin", async () => {
    expect((await listAccounts(db, admin)).map((a) => a.email)).not.toContain("admin@t.dev");
    await expect(setAccountActive(db, admin, admin.id, false)).rejects.toMatchObject({ status: 403 });
    await expect(resetPassword(db, admin, admin.id, "another-password")).rejects.toMatchObject({ status: 403 });
    await expect(updateAccount(db, admin, 9999, { name: "X" })).rejects.toMatchObject({ status: 404 });
    expect(accountInput.safeParse({ ...nina, email: "n@t.dev", role: "admin" }).success).toBe(false);
  });
});

describe("creating and editing", () => {
  it("creates an account that can sign in, and never returns the password hash", async () => {
    const a = await createAccount(db, admin, nina);
    expect(a).toEqual({ id: a.id, name: "Nina New", email: "nina@t.dev", role: "staff", deactivatedAt: null });
    expect(JSON.stringify(await listAccounts(db, admin))).not.toMatch(/hash/i);
    const [row] = await db.select().from(users).where(eq(users.id, a.id));
    expect(await bcrypt.compare("first-password", row.passwordHash)).toBe(true);
    expect(await login(db, "nina@t.dev", "first-password")).not.toBeNull();
  });

  it("refuses an email that is already used, whatever its case", async () => {
    await expect(createAccount(db, admin, { ...nina, email: "IVY@t.dev" })).rejects.toThrow(/already exists/);
    await expect(updateAccount(db, admin, f.omar.id, { email: "IVY@t.dev" })).rejects.toMatchObject({ status: 409 });
  });

  it("checks password length, counting bytes", () => {
    const ok = (password: string) => accountInput.safeParse({ ...nina, email: "n@t.dev", password }).success;
    expect([ok("short"), ok("long-enough"), ok("a".repeat(72)), ok("a".repeat(73)), ok("é".repeat(37))]).toEqual([
      false, true, true, false, false,
    ]);
  });
});

describe("signing people out", () => {
  it("ends their sessions when the password is reset", async () => {
    const a = await createAccount(db, admin, nina);
    const { token } = (await login(db, "nina@t.dev", "first-password"))!;
    expect(await actorFromToken(db, token)).toMatchObject({ id: a.id });
    await resetPassword(db, admin, a.id, "second-password");
    expect(await actorFromToken(db, token)).toBeNull();
    expect(await login(db, "nina@t.dev", "first-password")).toBeNull();
    expect(await login(db, "nina@t.dev", "second-password")).not.toBeNull();
  });

  it("locks out a deactivated account until it is reactivated", async () => {
    const a = await createAccount(db, admin, nina);
    const { token } = (await login(db, "nina@t.dev", "first-password"))!;
    await setAccountActive(db, admin, a.id, false);
    expect(await actorFromToken(db, token)).toBeNull();
    await expect(login(db, "nina@t.dev", "first-password")).rejects.toThrow(/deactivated/);
    expect(await login(db, "nina@t.dev", "wrong-password")).toBeNull(); // says nothing about the account
    await setAccountActive(db, admin, a.id, true);
    expect(await login(db, "nina@t.dev", "first-password")).not.toBeNull();
  });
});

describe("deactivated instructors", () => {
  it("keep their sessions but can't be given new ones", async () => {
    expect((await listAccounts(db, admin)).find((a) => a.id === f.ivy.id)!.upcomingSessions).toBe(1);
    await setAccountActive(db, admin, f.ivy.id, false);

    expect((await listInstructors(db)).map((i) => i.id)).toEqual([f.omar.id]);
    await expect(
      createSession(db, admin, { classId: f.cls.id, date: day, time: "10:00", roomId: f.room.id, primaryInstructorId: f.ivy.id }),
    ).rejects.toThrow(/deactivated/);
    const other = await createSession(db, admin, {
      classId: f.cls.id, date: day, time: "10:00", roomId: f.room.id, primaryInstructorId: f.omar.id,
    });
    await expect(addCoInstructor(db, admin, other.id, f.ivy.id)).rejects.toThrow(/deactivated/);

    // Ivy's existing session can still be edited, and handed to someone else.
    await updateSession(db, admin, f.session.id, { capacity: 5, primaryInstructorId: f.ivy.id });
    const { session } = await updateSession(db, admin, f.session.id, { primaryInstructorId: f.omar.id });
    expect(session.primaryInstructorId).toBe(f.omar.id);
  });
});
