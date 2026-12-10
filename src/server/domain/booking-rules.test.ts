import { describe, expect, it } from "vitest";
import { allowedTransitions, cancelReasonError, isMembershipExpired, transitionError } from "./booking-rules";

const before = { sessionStarted: false, sessionStartLabel: "Tue 21 Jan · 18:30" };
const after = { sessionStarted: true, sessionStartLabel: "Tue 21 Jan · 18:30" };

describe("transitionError", () => {
  it("lets booked and waitlisted be cancelled before the session", () => {
    expect(transitionError("booked", "cancelled", before)).toBeNull();
    expect(transitionError("waitlisted", "cancelled", before)).toBeNull();
  });

  it("needs a reason to cancel a booked spot once the session started", () => {
    expect(cancelReasonError("booked", undefined, after)).toMatch(/already started .* needs a reason/);
    expect(cancelReasonError("booked", "   ", after)).toMatch(/needs a reason/);
    expect(cancelReasonError("booked", "Called ahead", after)).toBeNull();
    expect(cancelReasonError("booked", undefined, before)).toBeNull();
    expect(cancelReasonError("waitlisted", undefined, after)).toBeNull();
  });

  it("only settles booked bookings, and only after start", () => {
    expect(transitionError("booked", "attended", after)).toBeNull();
    expect(transitionError("booked", "no_show", after)).toBeNull();
    expect(transitionError("booked", "attended", before)).toMatch(/before the session starts/);
    expect(transitionError("waitlisted", "attended", after)).toMatch(/Only booked/);
  });

  it("treats cancelled, attended and no-show as final", () => {
    for (const from of ["cancelled", "attended", "no_show"] as const) {
      for (const to of ["cancelled", "attended", "no_show"] as const) {
        expect(transitionError(from, to, after)).not.toBeNull();
      }
    }
  });

  it("lists allowed actions", () => {
    expect(allowedTransitions("booked", before)).toEqual(["cancelled"]);
    expect(allowedTransitions("booked", after)).toEqual(["cancelled", "attended", "no_show"]);
    expect(allowedTransitions("waitlisted", after)).toEqual(["cancelled"]);
    expect(allowedTransitions("attended", after)).toEqual([]);
  });
});

describe("isMembershipExpired", () => {
  it("is valid through the expiry day itself", () => {
    expect(isMembershipExpired("2026-12-09", "2026-12-09")).toBe(false);
    expect(isMembershipExpired("2026-12-08", "2026-12-09")).toBe(true);
  });
});
