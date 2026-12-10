import { BookOpenCheck, CalendarDays, Hourglass, UserX } from "lucide-react";
import Link from "next/link";
import { AttendanceChart } from "@/components/dashboard/attendance-chart";
import { ClassBreakdown, StatusBreakdown } from "@/components/dashboard/breakdowns";
import { StatTile } from "@/components/dashboard/stat-tile";
import { CapacityColumns } from "@/components/sessions/capacity-columns";
import { Card, CardTitle, EmptyState } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { addDays, formatDay, formatPlainDate, studioInstant, studioTime, todayInStudio } from "@/lib/time";
import { isStaff } from "@/server/actor";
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
    isStaff(actor) ? listAlerts(db, actor) : Promise.resolve([]),
  ]);
  const next = todaySessions.find((s) => new Date(s.startsAt).getTime() > Date.now());
  const settled = d.byStatus.filter((r) => r.status === "attended" || r.status === "no_show");
  const attended = d.byStatus.find((r) => r.status === "attended")?.n ?? 0;
  const settledTotal = settled.reduce((sum, r) => sum + r.n, 0);
  const showUpRate = settledTotal ? Math.round((attended / settledTotal) * 100) : 0;

  return (
    <div>
      <div className="mb-8">
        <p className="text-overline text-ink-muted">{formatDay(new Date())}</p>
        <h1 className="text-h1">Hello, {actor.name.split(" ")[0]}</h1>
        <p className="text-small text-ink-muted mt-1">
          {isStaff(actor) ? "Here's the whole studio today." : "Here's how your sessions are going."}
        </p>
      </div>

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sessions today" value={d.sessionsToday} icon={CalendarDays} tone="primary" />
        <StatTile label="Bookings made today" value={d.bookingsToday} icon={BookOpenCheck} />
        <StatTile label="No-shows this week" value={d.noShowsThisWeek} icon={UserX} />
        <StatTile label="Members waitlisted now" value={d.waitlistedMembers} icon={Hourglass} tone="accent" />
      </div>

      {/* Row 1: today | hero chart | status. Equal-height cards of moderate size. */}
      <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-2 xl:grid-cols-[1fr_1.3fr_1fr]">
        <Card className="flex h-full flex-col bg-surface-muted shadow-none">
          <CardTitle
            overline="Today"
            title={`${todaySessions.length} session${todaySessions.length === 1 ? "" : "s"}`}
            action={<Link href="/sessions" className="text-small font-semibold text-primary-strong hover:underline">Schedule</Link>}
          />
          {todaySessions.length ? (
            <CapacityColumns sessions={todaySessions} compact />
          ) : (
            <EmptyState title="Nothing scheduled today" body="Enjoy the quiet." />
          )}
          {next ? (
            <Link
              href={`/sessions/${next.id}`}
              className="lift mt-auto flex items-center gap-3 rounded-sm bg-surface px-4 py-3 text-small hover:bg-primary-tint"
            >
              <span className="text-overline text-ink-muted">Up next</span>
              <span className="font-semibold">{next.classTitle}</span>
              <span className="ml-auto tabular text-ink-muted">{studioTime(new Date(next.startsAt))} · {next.roomName}</span>
            </Link>
          ) : todaySessions.length ? (
            <p className="mt-auto rounded-sm bg-surface px-4 py-3 text-small text-ink-muted">
              All of today&apos;s sessions have started.
            </p>
          ) : null}
        </Card>

        <div className="animate-[rise-in_var(--dur-base)_var(--ease-out)_200ms_both]">
          <AttendanceChart weeks={d.weekly} />
        </div>

        <Card className="flex h-full flex-col bg-surface-muted shadow-none animate-[rise-in_var(--dur-base)_var(--ease-out)_320ms_both] lg:col-span-2 xl:col-span-1">
          <CardTitle overline="All time" title="Bookings by status" />
          <StatusBreakdown rows={d.byStatus} />
          <div className="mt-auto flex items-end justify-between gap-4 rounded-md bg-surface px-5 py-4">
            <div>
              <p className="text-small text-ink-muted">Show-up rate</p>
              <p className="text-stat tabular">{showUpRate}%</p>
            </div>
            <p className="max-w-[10rem] text-right text-caption text-ink-muted">
              Attended out of all settled bookings
            </p>
          </div>
        </Card>
      </div>

      {/* Row 2: bookings by class | membership alerts. */}
      <div
        className={`mt-6 grid items-stretch gap-6 animate-[rise-in_var(--dur-base)_var(--ease-out)_320ms_both] ${
          isStaff(actor) ? "lg:grid-cols-[1.3fr_1fr]" : ""
        }`}
      >
        <Card className="h-full bg-surface-muted shadow-none">
          <CardTitle overline="Excluding cancelled" title="Bookings by class" />
          <ClassBreakdown rows={d.byClass} twoColumn={!isStaff(actor)} />
        </Card>
        {isStaff(actor) ? (
          <Card className="flex h-full flex-col bg-surface-muted shadow-none">
            <CardTitle
              overline="Memberships"
              title={`${alerts.length} alert${alerts.length === 1 ? "" : "s"}`}
              action={<Link href="/alerts" className="text-small font-semibold text-primary-strong hover:underline">See all</Link>}
            />
            <ul className="flex flex-col gap-2">
              {alerts.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link href="/alerts" className="flex items-center gap-3 rounded-sm bg-surface px-4 py-2.5 text-small hover:bg-primary-tint">
                    <span className="min-w-0 flex-1 truncate font-semibold">{a.name}</span>
                    <span className="tabular text-caption text-ink-muted">{formatPlainDate(a.membershipExpiresOn)}</span>
                    <StatusBadge status={a.state === "expired" ? "expired" : "expiring"} />
                  </Link>
                </li>
              ))}
              {!alerts.length ? <li className="text-small text-ink-muted">No memberships need attention.</li> : null}
            </ul>
            {alerts.length > 5 ? (
              <p className="text-caption text-ink-muted mt-auto pt-3">+{alerts.length - 5} more on the alerts page</p>
            ) : null}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
