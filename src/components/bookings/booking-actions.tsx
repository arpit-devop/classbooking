"use client";
import { CheckCheck, UserX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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
 * If the server refuses, its message is shown under the buttons.
 */
export function BookingActions({
  bookingId,
  actions,
  memberName,
  size = "sm",
}: {
  bookingId: number;
  actions: ManualTarget[];
  memberName: string;
  size?: "sm" | "md";
}) {
  const { toast, flash } = useToast();
  const { run, pending, error } = useMutation();

  async function act(target: ManualTarget) {
    const res = await run(() => api<ActionResult>(`/bookings/${bookingId}/${PATH[target]}`, { method: "POST" }));
    if (!res) return;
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
          <Button size={size} variant="destructive" loading={pending} onClick={() => act("cancelled")}>
            <X size={16} aria-hidden /> Cancel
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="page-enter max-w-xs text-right text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
