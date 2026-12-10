import { z } from "zod";
import { MAX_ID } from "./errors";
import { isPlainDate, isPlainMonth } from "@/lib/time";
import { bookingStatus, colorKey } from "./db/schema";
import { MAX_PASSWORD_BYTES } from "./password";
import { MANAGED_ROLES } from "./services/accounts";
import { SORTS } from "./services/booking-search";
import { MAX_WEEKS } from "./services/recurring-bookings";

const id = z.coerce.number().int().positive().max(MAX_ID);
const isoDate = z.string().refine(isPlainDate, "Use a real YYYY-MM-DD date");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a HH:mm time");
const duration = z.coerce.number().int().min(5, "At least 5 minutes").max(600, "At most 600 minutes");
const capacity = z.coerce.number().int().min(1, "At least 1 spot").max(500, "At most 500 spots");

const NOTHING_TO_CHANGE = "Send at least one field to change";
const changesSomething = (v: object) => Object.keys(v).length > 0;

export const classInput = z.object({
  title: z.string().trim().min(1, "Give the class a title").max(120),
  description: z.string().trim().max(2000).default(""),
  discipline: z.string().trim().min(1, "Give the class a discipline").max(60),
  colorKey: z.enum(colorKey.enumValues),
  defaultDurationMin: duration,
  defaultCapacity: capacity,
});
/** Fields left out stay as they are. Without this, a missing description would get its "" default and be wiped. */
export const classUpdate = classInput
  .extend({ description: z.string().trim().max(2000) })
  .partial()
  .refine(changesSomething, NOTHING_TO_CHANGE);

export const sessionInput = z.object({
  date: isoDate,
  time: hhmm,
  durationMin: duration.optional(),
  capacity: capacity.optional(),
  roomId: id,
  primaryInstructorId: id,
});

export const sessionUpdate = sessionInput
  .partial()
  .refine((v) => !v.date === !v.time, "Change the date and time together");

export const generateInput = z.object({
  primaryInstructorId: id,
  roomId: id,
  weekdays: z.array(z.number().int().min(1).max(7)).min(1, "Pick at least one weekday"),
  time: hhmm,
  durationMin: duration.optional(),
  capacity: capacity.optional(),
  fromDate: isoDate,
  toDate: isoDate,
});

export const memberInput = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120),
  email: z.email("Enter a valid email"),
  membershipExpiresOn: isoDate,
});
export const memberUpdate = memberInput.partial().refine(changesSomething, NOTHING_TO_CHANGE);

/** For a list page: nonsense in the URL falls back to the first page. */
export const membersQuery = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(20),
});

export const bookingInput = z.object({ sessionId: id, memberId: id });
export const recurringBookingInput = bookingInput.extend({
  weeks: z.number().int().min(2, "At least 2 weeks").max(MAX_WEEKS, `At most ${MAX_WEEKS} weeks`),
});
export const noteInput = z.object({ note: z.string().trim().min(1, "Write a note").max(2000) });
export const cancelInput = z.object({ note: z.string().trim().max(2000).optional() });
export const coInstructorInput = z.object({ instructorId: id });

export const bookingQuery = z.object({
  q: z.string().trim().max(100).optional(),
  classId: id.optional(),
  sessionId: id.optional(),
  status: z.enum(bookingStatus.enumValues).optional(),
  sort: z.enum(SORTS).optional(),
  dir: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).optional(),
  pageSize: z.coerce.number().int().min(5).max(100).optional(),
});

export const password = z
  .string({ error: "Enter a password" })
  .min(8, "Use at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= MAX_PASSWORD_BYTES, "Use a shorter password (72 characters at most)");
export const accountInput = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120),
  email: z.email("Enter a valid email"),
  role: z.enum(MANAGED_ROLES),
  password,
});
export const accountUpdate = accountInput
  .pick({ name: true, email: true })
  .partial()
  .refine(changesSomething, NOTHING_TO_CHANGE);
export const passwordInput = z.object({ password });

export const payRateInput = z.object({
  /** Rupees per session. */
  amount: z.number("Enter an amount").min(0, "Can't be negative").max(100_000, "At most 1,00,000 per session").multipleOf(0.01, "At most two decimals"),
  from: isoDate,
});
export const payRateRemoval = z.object({ from: isoDate });
export const payrollQuery = z.object({
  month: z.string().refine(isPlainMonth, "Use a YYYY-MM month"),
  instructorId: id.optional(),
});
export const utilizationQuery = z.object({ from: isoDate, to: isoDate });

/** Turn URLSearchParams / Next searchParams into a plain object, dropping empty values. */
export function queryObject(params: URLSearchParams | Record<string, string | string[] | undefined>) {
  const entries =
    params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params);
  return Object.fromEntries(
    entries
      .map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])
      .filter(([, v]) => v !== undefined && v !== ""),
  );
}
