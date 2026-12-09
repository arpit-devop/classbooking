import { BookOpenCheck, CalendarDays, Hourglass, UserX } from "lucide-react";
import Link from "next/link";
import { AttendanceChart } from "@/components/dashboard/attendance-chart";
import { ClassBreakdown, StatusBreakdown } from "@/components/dashboard/breakdowns";
import { StatTile } from "@/components/dashboard/stat-tile";
import { CapacityColumns } from "@/components/sessions/capacity-columns";
import { SessionListRow } from "@/components/sessions/session-row";
import { Card, CardTitle, EmptyState } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { addDays, formatDay, formatPlainDate, studioInstant, todayInStudio } from "@/lib/time";
import { pageContext } from "@/server/page";
import { listAlerts } from "@/server/services/alerts";
import { getDashboard } from "@/server/services/dashboard";
import { listSessions } from "@/server/services/sessions";

export const metadata = { title: "Dashboard · Studio Booking" };

export default async function DashboardPage() {
  const { actor, db } = await pageContext();
  const today = todayInStudio();
  const [d, todaySessions, alerts] = await Promise.all([
    getDashboard(db, actor),
    listSessions(db, actor, { from: studioInstant(today, "00:00"), to: studioInstant(addDays(today, 1), "00:00") }),
    actor.role === "staff" ? listAlerts(db, actor) : Promise.resolve([]),
  ]);
  const upcoming = todaySessions.filter((s) => new Date(s.startsAt).getTime() > Date.now());

  return (
    <div>
      <div className="mb-8">
        <p className="text-overline text-ink-muted">{formatDay(new Date())}</p>
        <h1 className="text-h1">Hello, {actor.name.split(" ")[0]}</h1>
        <p className="text-small text-ink-muted mt-1">
          {actor.role === "staff" ? "Here's the whole studio today." : "Here's how your sessions are going."}
        </p>
      </div>

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sessions today" value={d.sessionsToday} icon={CalendarDays} tone="primary" />
        <StatTile label="Bookings made today" value={d.bookingsToday} icon={BookOpenCheck} />
        <StatTile label="No-shows this week" value={d.noShowsThisWeek} icon={UserX} />
        <StatTile label="Members waitlisted now" value={d.waitlistedMembers} icon={Hourglass} tone="accent" />
      </div>

      {/* Row 1: today | hero chart | status + alerts. Columns stretch to equal height. */}
      <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-2 xl:grid-cols-[1fr_1.25fr_1fr]">
        <Card className="flex h-full flex-col bg-surface-muted shadow-none">
          <CardTitle overline="Today" title={`${todaySessions.length} session${todaySessions.length === 1 ? "" : "s"}`} />
          {todaySessions.length ? (
            <CapacityColumns sessions={todaySessions} />
          ) : (
            <EmptyState title="Nothing scheduled today" body="Enjoy the quiet." />
          )}
          {todaySessions.length ? (
            <>
              <p className="text-overline text-ink-muted mt-6 mb-3">{upcoming.length ? "Up next" : "Earlier today"}</p>
              <ul className="flex flex-col gap-3">
                {(upcoming.length ? upcoming.slice(0, 3) : todaySessions.slice(-3)).map((s) => (
                  <SessionListRow key={s.id} s={s} showDate={false} />
                ))}
              </ul>
            </>
          ) : null}
        </Card>

        <div className="animate-[rise-in_var(--dur-base)_var(--ease-out)_200ms_both]">
          <AttendanceChart weeks={d.weekly} />
        </div>

        <div className="flex flex-col gap-6 animate-[rise-in_var(--dur-base)_var(--ease-out)_320ms_both] lg:col-span-2 lg:grid lg:grid-cols-2 xl:col-span-1 xl:flex">
          <Card className="bg-surface-muted shadow-none">
            <CardTitle overline="All time" title="Bookings by status" />
            <StatusBreakdown rows={d.byStatus} />
          </Card>
          {actor.role === "staff" ? (
            <Card className="flex flex-1 flex-col bg-surface-muted shadow-none">
              <CardTitle
                overline="Memberships"
                title={`${alerts.length} alert${alerts.length === 1 ? "" : "s"}`}
                action={<Link href="/alerts" className="text-small font-semibold text-primary-strong hover:underline">See all</Link>}
              />
              <ul className="flex flex-col gap-2">
                {alerts.slice(0, 6).map((a) => (
                  <li key={a.id}>
                    <Link href="/alerts" className="flex items-center gap-3 rounded-sm bg-surface px-3 py-2.5 text-small hover:bg-primary-tint">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{a.name}</span>
                        <span className="block text-caption text-ink-muted">{formatPlainDate(a.membershipExpiresOn)}</span>
                      </span>
                      <StatusBadge status={a.state === "expired" ? "expired" : "expiring"} />
                    </Link>
                  </li>
                ))}
                {!alerts.length ? <li className="text-small text-ink-muted">No memberships need attention.</li> : null}
              </ul>
              {alerts.length > 6 ? (
                <p className="text-caption text-ink-muted pt-3">+{alerts.length - 6} more on the alerts page</p>
              ) : null}
            </Card>
          ) : null}
        </div>
      </div>

      {/* Row 2: bookings by class across the full width. */}
      <Card className="mt-6 bg-surface-muted shadow-none animate-[rise-in_var(--dur-base)_var(--ease-out)_320ms_both]">
        <CardTitle overline="Excluding cancelled" title="Bookings by class" />
        <ClassBreakdown rows={d.byClass} />
      </Card>
    </div>
  );
}
