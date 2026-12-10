import { describe, expect, it } from "vitest";
import { isInvalidValue } from "./errors";
import { accountUpdate, bookingInput, classUpdate, memberInput, membersQuery, memberUpdate, sessionInput } from "./validation";

describe("request validation", () => {
  it("leaves a class description alone when it isn't sent", () => {
    expect(classUpdate.parse({ title: "New" })).toEqual({ title: "New" });
    expect(classUpdate.parse({ description: "" })).toEqual({ description: "" });
  });

  it("refuses updates that change nothing", () => {
    for (const s of [classUpdate, memberUpdate, accountUpdate]) expect(s.safeParse({}).success).toBe(false);
  });

  it("refuses dates that don't exist and ids Postgres can't hold", () => {
    const member = { name: "A", email: "a@t.dev" };
    expect(memberInput.safeParse({ ...member, membershipExpiresOn: "2026-02-31" }).success).toBe(false);
    expect(memberInput.safeParse({ ...member, membershipExpiresOn: "2028-02-29" }).success).toBe(true);
    expect(sessionInput.safeParse({ date: "0000-01-01", time: "10:00", roomId: 1, primaryInstructorId: 1 }).success).toBe(false);
    expect(bookingInput.safeParse({ sessionId: 99_999_999_999, memberId: 1 }).success).toBe(false);
  });

  it("falls back to the first page for a nonsense page number", () => {
    expect(membersQuery.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(membersQuery.parse({ page: "1.5", pageSize: "1e9" })).toEqual({ page: 1, pageSize: 20 });
    expect(membersQuery.parse({ page: "3", pageSize: "50", q: "a" })).toEqual({ q: "a", page: 3, pageSize: 50 });
  });

  it("tells a bad value apart from a fault of our own", () => {
    expect(isInvalidValue({ cause: { code: "22021" } })).toBe(true);
    expect(isInvalidValue({ code: "42P01" })).toBe(false);
    expect(isInvalidValue(new Error("x"))).toBe(false);
  });
});
