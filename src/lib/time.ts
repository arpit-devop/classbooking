/**
 * All studio-facing dates and times are interpreted in one timezone. Sessions
 * are stored as absolute instants (timestamptz); these helpers convert to and
 * from the studio's wall clock. Shared by server and client so both agree.
 */
import { parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const STUDIO_TZ = process.env.NEXT_PUBLIC_STUDIO_TZ || "Asia/Kolkata";

/** "2026-12-09" + "18:30" in the studio timezone -> absolute Date */
export function studioInstant(date: string, time: string): Date {
  return fromZonedTime(`${date}T${time}:00`, STUDIO_TZ);
}

/** Studio-local calendar date, "YYYY-MM-DD" */
export function studioDate(d: Date): string {
  return formatInTimeZone(d, STUDIO_TZ, "yyyy-MM-dd");
}

/** Studio-local wall time, "HH:mm" */
export function studioTime(d: Date): string {
  return formatInTimeZone(d, STUDIO_TZ, "HH:mm");
}

/** True for a real calendar date from 1900 on, written "YYYY-MM-DD" (so not "2026-02-31"). */
export function isPlainDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900") return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** True for a month written "YYYY-MM". */
export function isPlainMonth(value: string | undefined): value is string {
  return !!value && isPlainDate(`${value}-01`);
}

/** Move a "YYYY-MM" month forwards or backwards. */
export function addMonths(month: string, n: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

/** "December 2026" for a "YYYY-MM" month */
export function formatMonth(month: string): string {
  return formatInTimeZone(new Date(`${month}-01T12:00:00Z`), "UTC", "MMMM yyyy");
}

export function todayInStudio(now = new Date()): string {
  return studioDate(now);
}

/** Add days to a "YYYY-MM-DD" date string. */
export function addDays(date: string, days: number): string {
  // Plain calendar maths in UTC: parsing "YYYY-MM-DD" as local time would
  // shift the day on machines east of UTC.
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO weekday of a "YYYY-MM-DD" date: 1 = Monday ... 7 = Sunday */
export function isoWeekday(date: string): number {
  const d = parseISO(date + "T00:00:00Z").getUTCDay();
  return d === 0 ? 7 : d;
}

/** "Tue 21 Jan · 18:30" */
export function formatSessionStart(d: Date | string): string {
  return formatInTimeZone(new Date(d), STUDIO_TZ, "EEE d MMM · HH:mm");
}

/** "Tue 21 Jan" */
export function formatDay(d: Date | string): string {
  return formatInTimeZone(new Date(d), STUDIO_TZ, "EEE d MMM");
}

/** "21 Jan 2026" for a plain date string */
export function formatPlainDate(date: string): string {
  return formatInTimeZone(parseISO(date + "T12:00:00Z"), "UTC", "d MMM yyyy");
}

/** "18:30–19:30" */
export function formatTimeRange(start: Date | string, durationMin: number): string {
  const s = new Date(start);
  const e = new Date(s.getTime() + durationMin * 60_000);
  return `${studioTime(s)}–${studioTime(e)}`;
}

/** "9 Dec, 14:05" for event timestamps */
export function formatTimestamp(d: Date | string): string {
  return formatInTimeZone(new Date(d), STUDIO_TZ, "d MMM yyyy, HH:mm");
}

export function daysBetween(from: string, to: string): number {
  const ms = (s: string) => new Date(s + "T00:00:00Z").getTime();
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}
