"use client";
import { CheckCheck, UserX, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import type { ManualTarget } from "@/server/domain/booking-rules";

type ActionResult = { memberName: string; promoted?: { bookingId: number; memberName: string }[] };

const PATH: Record<ManualTarget, string> = { cancelled: "cancel", attended: "attend", no_show: "no-show" };

/**
 * Buttons for the transitions the server says are allowed right now. Nothing
 * changes on screen until the server confirms; then the page refreshes and
 * any members promoted off the waitlist flash and get a toast (motion.md §5).
 * If the server refuses, its message is shown under the buttons. Cancelling a
 * booked spot after the session started first asks for the required reason.
 */
export function BookingActions({
  bookingId,
  actions,
  memberName,
  cancelNeedsReason = false,
  size = "sm",
}: {
  bookingId: number;
  actions: ManualTarget[];
  memberName: string;
  cancelNeedsReason?: boolean;
  size?: "sm" | "md";
}) {
  const { toast, flash } = useToast();
  const { run, pending, error, setError } = useMutation();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");

  function closeDialog() {
    setAsking(false);
    setReason("");
    setError(null);
  }

  async function act(target: ManualTarget, note?: string) {
    const res = await run(() =>
      api<ActionResult>(`/bookings/${bookingId}/${PATH[target]}`, {
        method: "POST",
        body: note ? { note } : undefined,
      }),
    );
    if (!res) return;
    closeDialog();
    if (target !== "cancelled") {
      toast(`${memberName} marked ${target === "attended" ? "attended" : "no-show"}`);
      return;
    }
    const promoted = res.promoted ?? [];
    flash(promoted.map((p) => p.bookingId));
    toast(
      promoted.length ? (
        <>
          Booking cancelled · <b>{promoted.map((p) => p.memberName).join(", ")}</b> moved off the waitlist
        </>
      ) : (
        "Booking cancelled"
      ),
      promoted.length === 1 ? { href: `/bookings/${promoted[0].bookingId}`, label: "View" } : undefined,
    );
  }

  if (!actions.length) return null;
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {actions.includes("attended") ? (
          <Button size={size} variant="secondary" disabled={pending} onClick={() => act("attended")}>
            <CheckCheck size={16} aria-hidden /> Attended
          </Button>
        ) : null}
        {actions.includes("no_show") ? (
          <Button size={size} variant="secondary" disabled={pending} onClick={() => act("no_show")}>
            <UserX size={16} aria-hidden /> No show
          </Button>
        ) : null}
        {actions.includes("cancelled") ? (
          <Button size={size} variant="destructive" loading={pending && !asking} onClick={() => (cancelNeedsReason ? setAsking(true) : act("cancelled"))}>
            <X size={16} aria-hidden /> Cancel
          </Button>
        ) : null}
      </div>
      {error && !asking ? (
        <p role="alert" className="page-enter max-w-xs text-right text-caption text-danger">
          {error}
        </p>
      ) : null}
      <Dialog open={asking} onClose={closeDialog} title="Cancel after the session started?">
        <form
          className="flex flex-col gap-4 text-left"
          onSubmit={(e) => {
            e.preventDefault();
            act("cancelled", reason.trim());
          }}
        >
          <p className="text-small text-ink-muted">
            This takes {memberName} off the attendance record, and nobody is promoted from the waitlist. If they
            just didn&apos;t come, mark them No show instead.
          </p>
          <Field label="Reason" hint="Saved permanently in the booking history.">
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
              required
              autoFocus
              placeholder="e.g. Called before class, we forgot to cancel"
            />
          </Field>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeDialog}>Keep booking</Button>
            <Button type="submit" variant="destructive" loading={pending} disabled={!reason.trim()}>
              Cancel booking
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
