import { Clock, MapPin, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { DisciplineIconChip } from "@/components/sessions/discipline";
import { buttonClass } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDay, formatTimeRange } from "@/lib/time";
import { getDb } from "@/server/db";
import { load } from "@/server/page";
import { getBookingByToken } from "@/server/services/public";

// Private link: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = {
  title: "Your booking · Studio Booking",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Booking = Awaited<ReturnType<typeof getBookingByToken>>;

function message(b: Booking) {
  switch (b.status) {
    case "booked":
      return b.started ? "This class has started." : "You have a spot. See you there!";
    case "waitlisted":
      if (b.started) return "This class has started, and no spot opened up.";
      return "When a spot opens, the next person in line gets it automatically. Come back to this page to see your place.";
    case "cancelled":
      return "This booking was cancelled. Contact the studio if you didn't expect that.";
    case "attended":
      return "Thanks for coming!";
    case "no_show":
      return "You were marked as a no-show. Contact the studio if that's wrong.";
  }
}

/** What a member sees from the link staff send them. No sign-in. */
export default async function MemberBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: b, error } = await load(() => getBookingByToken(getDb(), token));
  if (error) throw error;

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg">
        <p className="text-overline text-ink-muted">Your booking</p>
        <h1 className="text-h1 mb-6">Hi {b.firstName}</h1>

        <div className="mb-6 flex items-center gap-4 rounded-md bg-surface-muted p-5">
          <DisciplineIconChip colorKey={b.colorKey} />
          <div>
            <h2 className="text-h3">{b.classTitle}</h2>
            <ul className="text-small text-ink-muted mt-1 flex flex-col gap-1">
              <li className="flex items-center gap-1 tabular">
                <Clock size={14} aria-hidden /> {formatDay(b.startsAt)} · {formatTimeRange(b.startsAt, b.durationMin)}
              </li>
              <li className="flex items-center gap-1"><MapPin size={14} aria-hidden /> {b.roomName}</li>
              <li className="flex items-center gap-1"><User size={14} aria-hidden /> {b.instructorName}</li>
            </ul>
          </div>
        </div>

        <StatusBadge status={b.status} />
        {b.waitlist ? (
          <p className="mt-3 flex items-baseline gap-2">
            <span className="text-stat tabular">#{b.waitlist.position}</span>
            <span className="text-body text-ink-muted">of {b.waitlist.of} on the waitlist</span>
          </p>
        ) : null}
        <p className="text-body mt-3">{message(b)}</p>
        {b.membershipExpired ? (
          <p className="mt-4 rounded-sm bg-danger-tint px-4 py-3 text-small text-danger">
            Your membership has expired, so you&apos;ll be skipped when a spot opens. Contact the studio to renew it.
          </p>
        ) : null}

        <Link href="/schedule" className={buttonClass("outline", "md", "mt-8")}>See all classes</Link>
      </div>
    </PublicShell>
  );
}
