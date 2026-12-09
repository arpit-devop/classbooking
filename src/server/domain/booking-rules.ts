/**
 * The booking state machine, in one place. Services call `transitionError`
 * before every status change, and the UI asks `allowedTransitions` which
 * buttons to show, so both always agree on what is legal.
 *
 *   (new) ──► booked ──cancel──► cancelled
 *     │         │ └─(after start)─► attended | no_show
 *     └(full)─► waitlisted ──cancel──► cancelled
 *               waitlisted ──(auto-promote, system only)──► booked
 */
import type { BookingStatus } from "../db/schema";

export const STATUS_LABEL: Record<BookingStatus, string> = {
  booked: "Booked",
  waitlisted: "Waitlisted",
  cancelled: "Cancelled",
  attended: "Attended",
  no_show: "No Show",
};

/** Statuses a booking can be moved to by a person (promotion is system-only). */
export type ManualTarget = "cancelled" | "attended" | "no_show";

export type TransitionContext = {
  /** Has the session's scheduled start passed? */
  sessionStarted: boolean;
  /** e.g. "Tue 21 Jan · 18:30", used in messages */
  sessionStartLabel: string;
};

const FINAL: BookingStatus[] = ["cancelled", "attended", "no_show"];

/** Why `from -> to` is illegal, or null if it is allowed. */
export function transitionError(
  from: BookingStatus,
  to: ManualTarget,
  ctx: TransitionContext,
): string | null {
  if (from === to) return `Booking is already ${STATUS_LABEL[from]}.`;

  if (FINAL.includes(from)) {
    return from === "cancelled"
      ? "Booking is already Cancelled; cancelled bookings can't change status."
      : `Booking was already settled as ${STATUS_LABEL[from]}; settled bookings can't change status.`;
  }

  if (to === "cancelled") {
    if (from === "booked" && ctx.sessionStarted) {
      return `Can't cancel: the session already started (${ctx.sessionStartLabel}). Mark it Attended or No Show instead.`;
    }
    return null; // booked (before start) or waitlisted (any time)
  }

  // to is attended | no_show
  if (from !== "booked") {
    return `Only booked bookings can be marked ${STATUS_LABEL[to]}; this one is ${STATUS_LABEL[from]}.`;
  }
  if (!ctx.sessionStarted) {
    return `Can't mark attendance before the session starts (${ctx.sessionStartLabel}).`;
  }
  return null;
}

export function allowedTransitions(from: BookingStatus, ctx: TransitionContext): ManualTarget[] {
  return (["cancelled", "attended", "no_show"] as const).filter(
    (to) => transitionError(from, to, ctx) === null,
  );
}

/** Today's date is after the expiry date. A membership is valid through its expiry day. */
export function isMembershipExpired(expiresOn: string, today: string): boolean {
  return expiresOn < today;
}
