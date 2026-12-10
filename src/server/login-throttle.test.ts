import bcrypt from "bcryptjs";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clock } from "./clock";
import type { Db } from "./db";
import { loginAttempts, users } from "./db/schema";
import { MAX_PER_ACCOUNT, MAX_PER_ADDRESS } from "./login-throttle";
import { freshDb } from "./test/db";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
const { login } = await import("./auth");

let db: Db;
let close: () => Promise<void>;
const realNow = clock.now;
const email = "nina@t.dev";

beforeEach(async () => {
  if (close) await close();
  ({ db, close } = await freshDb());
  // Cost 4 keeps the many wrong guesses below quick.
  await db.insert(users).values({ email, name: "Nina", role: "staff", passwordHash: await bcrypt.hash("right-password", 4) });
});
afterEach(() => {
  clock.now = realNow;
});
afterAll(async () => close?.());

const wrong = (ip: string, to = email) => login(db, to, "wrong", ip);
const right = (ip: string) => login(db, email, "right-password", ip);
const fail = async (times: number, ip: string) => {
  for (let i = 0; i < times; i++) expect(await wrong(ip)).toBeNull();
};

describe("sign-in limit", () => {
  it("blocks an address after too many wrong passwords, even with the right one", async () => {
    await fail(MAX_PER_ACCOUNT, "1.1.1.1");
    await expect(wrong("1.1.1.1")).rejects.toMatchObject({ status: 429 });
    await expect(right("1.1.1.1")).rejects.toMatchObject({ status: 429 });
  });

  it("doesn't let a stranger lock the owner out", async () => {
    await fail(MAX_PER_ACCOUNT, "1.1.1.1");
    expect(await right("2.2.2.2")).not.toBeNull();
  });

  it("starts over after a correct password", async () => {
    await fail(MAX_PER_ACCOUNT - 1, "1.1.1.1");
    expect(await right("1.1.1.1")).not.toBeNull();
    await fail(MAX_PER_ACCOUNT, "1.1.1.1");
  });

  it("lifts after 15 minutes, and retrying meanwhile doesn't extend it", async () => {
    const t0 = Date.now();
    clock.now = () => new Date(t0);
    await fail(MAX_PER_ACCOUNT, "1.1.1.1");
    clock.now = () => new Date(t0 + 14 * 60_000);
    await expect(right("1.1.1.1")).rejects.toMatchObject({ status: 429 });
    clock.now = () => new Date(t0 + 15 * 60_000 + 1000);
    expect(await right("1.1.1.1")).not.toBeNull();
  });

  it("holds when the guesses arrive all at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 30 }, () => wrong("1.1.1.1")));
    expect(results.filter((r) => r.status === "fulfilled").length).toBeLessThanOrEqual(MAX_PER_ACCOUNT);
  });

  it("limits one address trying many emails, and stores neither in the clear", async () => {
    for (let i = 0; i < MAX_PER_ADDRESS; i++) await wrong("1.1.1.1", `user${i}@t.dev`);
    await expect(wrong("1.1.1.1", "one-more@t.dev")).rejects.toMatchObject({ status: 429 });
    expect(JSON.stringify(await db.select().from(loginAttempts))).not.toMatch(/t\.dev|1\.1\.1\.1/);
  });
});
