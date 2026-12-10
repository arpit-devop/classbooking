import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isoWeekday, isPlainDate, studioDate, studioInstant, studioTime } from "./time";

describe("studio time helpers", () => {
  it("round-trips a studio-local date and time (Asia/Kolkata)", () => {
    const d = studioInstant("2026-12-09", "06:30");
    expect(d.toISOString()).toBe("2026-12-09T01:00:00.000Z");
    expect(studioDate(d)).toBe("2026-12-09");
    expect(studioTime(d)).toBe("06:30");
  });

  it("accepts only real calendar dates", () => {
    expect(["2026-12-09", "2028-02-29"].every(isPlainDate)).toBe(true);
    expect(["2026-02-31", "2026-99-99", "2026-1-1", "", undefined].some(isPlainDate)).toBe(false);
  });

  it("does calendar maths without timezone drift", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-01", "2026-12-09")).toBe(8);
    expect(isoWeekday("2026-12-07")).toBe(1); // Monday
    expect(isoWeekday("2026-12-13")).toBe(7); // Sunday
  });
});
