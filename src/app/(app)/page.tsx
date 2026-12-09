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

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.25fr_1fr] xl:grid-cols-[1fr_1.25fr_1fr]">
        <div className="xl:col-start-2 xl:row-start-1 animate-[rise-in_var(--dur-base)_var(--ease-out)_200ms_both]">
          <AttendanceChart weeks={d.weekly} />
        </div>

        <Card className="bg-surface-muted shadow-none xl:col-start-1 xl:row-start-1">
          <CardTitle overline="Today" title={`${todaySessions.length} session${todaySessions.length === 1 ? "" : "s"}`} />
          {todaySessions.length ? (
            <CapacityColumns sessions={todaySessions} />
          ) : (
            <EmptyState title="Nothing scheduled today" body="Enjoy the quiet." />
          )}
          {upcoming.length ? (
            <>
              <p className="text-overline text-ink-muted mt-6 mb-3">Up next</p>
              <ul className="flex flex-col gap-3">
                {upcoming.slice(0, 2).map((s) => (
                  <SessionListRow key={s.id} s={s} showDate={false} />
                ))}
              </ul>
            </>
          ) : null}
        </Card>

        <div className="flex flex-col gap-6 animate-[rise-in_var(--dur-base)_var(--ease-out)_320ms_both] lg:col-span-2 xl:col-span-1">
          <Card className="bg-surface-muted shadow-none">
            <CardTitle overline="All time" title="Bookings by status" />
            <StatusBreakdown rows={d.byStatus} />
          </Card>
          <Card className="bg-surface-muted shadow-none">
            <CardTitle overline="Excluding cancelled" title="Bookings by class" />
            <ClassBreakdown rows={d.byClass} />
          </Card>
          {actor.role === "staff" ? (
            <Card className="bg-surface-muted shadow-none">
              <CardTitle
                overline="Memberships"
                title={`${alerts.length} alert${alerts.length === 1 ? "" : "s"}`}
                action={<Link href="/alerts" className="text-small font-semibold text-primary-strong hover:underline">See all</Link>}
              />
              <ul className="flex flex-col gap-2">
                {alerts.slice(0, 4).map((a) => (
                  <li key={a.id} className="flex items-center gap-3 text-small">
                    <span className="font-semibold">{a.name}</span>
                    <span className="text-ink-muted">{formatPlainDate(a.membershipExpiresOn)}</span>
                    <StatusBadge status={a.state === "expired" ? "expired" : "expiring"} className="ml-auto" />
                  </li>
                ))}
                {!alerts.length ? <li className="text-small text-ink-muted">No memberships need attention.</li> : null}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
