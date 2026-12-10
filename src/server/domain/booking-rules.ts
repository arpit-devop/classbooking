/**
 * The booking state machine, in one place. Services call `transitionError`
 * before every status change, and the UI asks `allowedTransitions` which
 * buttons to show, so both always agree on what is legal.
 *
 *   (new) ──► booked ──cancel──► cancelled
 *     │         │ └─(after start)─► attended | no_show | cancelled (reason required)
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

  // Booked or waitlisted, at any time; see `cancelReasonError` for late cancels.
  if (to === "cancelled") return null;

  // to is attended | no_show
  if (from !== "booked") {
    return `Only booked bookings can be marked ${STATUS_LABEL[to]}; this one is ${STATUS_LABEL[from]}.`;
  }
  if (!ctx.sessionStarted) {
    return `Can't mark attendance before the session starts (${ctx.sessionStartLabel}).`;
  }
  return null;
}

/**
 * Cancelling a booked spot after the session started is a correction to the
 * attendance record, so it must say why. Otherwise a no-show could quietly be
 * turned into a cancellation and disappear from the no-show numbers.
 */
export function cancelNeedsReason(from: BookingStatus, ctx: TransitionContext): boolean {
  return from === "booked" && ctx.sessionStarted;
}

/** Why a cancellation with this reason is refused, or null if it is fine. */
export function cancelReasonError(
  from: BookingStatus,
  reason: string | undefined,
  ctx: TransitionContext,
): string | null {
  if (!cancelNeedsReason(from, ctx) || reason?.trim()) return null;
  return `The session already started (${ctx.sessionStartLabel}), so cancelling needs a reason. If the member just didn't come, mark it No Show instead.`;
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
