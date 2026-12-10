import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { CapacityColumns } from "@/components/sessions/capacity-columns";
import { ArchivedToggle } from "@/components/sessions/archived-toggle";
import { SessionListRow } from "@/components/sessions/session-row";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { addDays, formatDay, formatPlainDate, isoWeekday, isPlainDate, studioDate, studioInstant, todayInStudio } from "@/lib/time";
import { isStaff } from "@/server/actor";
import { pageContext } from "@/server/page";
import { listSessions, splitArchived } from "@/server/services/sessions";

export const metadata = { title: "Schedule · Studio Booking" };

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ date?: string; archived?: string }> }) {
  const { actor, db } = await pageContext();
  const today = todayInStudio();
  const { date: raw, archived } = await searchParams;
  const showArchived = archived === "1";
  const selected = isPlainDate(raw) ? raw : today;
  const monday = addDays(selected, 1 - isoWeekday(selected));
  const href = (date: string, withArchived = showArchived) =>
    `/sessions?date=${date}${withArchived ? "&archived=1" : ""}`;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  // One query for the week (scoped to the instructor's own sessions server-side).
  const all = await listSessions(db, actor, {
    from: studioInstant(monday, "00:00"),
    to: studioInstant(addDays(monday, 7), "00:00"),
  });
  const { visible: week, archivedCount } = splitArchived(all, showArchived);
  const byDay = new Map<string, typeof week>();
  for (const s of week) {
    const d = studioDate(new Date(s.startsAt));
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const daySessions = byDay.get(selected) ?? [];
  const hiddenToday = showArchived
    ? 0
    : all.filter((s) => s.classArchived && studioDate(new Date(s.startsAt)) === selected).length;

  return (
    <div>
      <PageHeader
        title={isStaff(actor) ? "Sessions" : "Schedule"}
        subtitle={`${isStaff(actor) ? "All rooms" : "Your sessions"} · week of ${formatPlainDate(monday)}`}
        actions={
          <>
            <ArchivedToggle show={showArchived} count={archivedCount} href={href(selected, !showArchived)} />
            {selected !== today ? (
              <Link href={href(today)} className={buttonClass("outline")}>Today</Link>
            ) : null}
            {isStaff(actor) ? (
              <>
                <Link href="/sessions/rooms" className={buttonClass("outline")}>Room use</Link>
                <Link href="/schedule" target="_blank" className={buttonClass("outline")}>Public schedule</Link>
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-8 flex items-center gap-2">
        <Link href={href(addDays(monday, -7))} aria-label="Previous week" className={buttonClass("secondary", "md", "w-11 px-0")}>
          <ChevronLeft size={20} aria-hidden />
        </Link>
        <ol className="flex flex-1 justify-between gap-2 overflow-x-auto">
          {days.map((d, i) => {
            const active = d === selected;
            const has = byDay.has(d);
            return (
              <li key={d}>
                <Link
                  href={href(d)}
                  aria-current={active ? "date" : undefined}
                  aria-label={`${formatPlainDate(d)}${has ? `, ${byDay.get(d)!.length} sessions` : ""}`}
                  className={cn(
                    "press flex h-16 w-14 flex-col items-center justify-center rounded-full",
                    active ? "bg-shell text-ink-on-shell" : "bg-surface-muted text-ink hover:bg-border",
                    d === today && !active && "ring-2 ring-primary-strong",
                  )}
                >
                  <span className="text-caption opacity-80">{LETTERS[i]}</span>
                  <span className="text-h3 tabular">{Number(d.slice(8))}</span>
                  <span className={cn("mt-0.5 h-1 w-1 rounded-full", has ? (active ? "bg-ink-on-shell" : "bg-primary-strong") : "bg-transparent")} />
                </Link>
              </li>
            );
          })}
        </ol>
        <Link href={href(addDays(monday, 7))} aria-label="Next week" className={buttonClass("secondary", "md", "w-11 px-0")}>
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>

      <h2 className="text-h2 mb-4">{formatDay(studioInstant(selected, "12:00"))}</h2>
      {daySessions.length ? (
        <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
          <div className="rounded-lg bg-surface-muted p-5">
            <CapacityColumns sessions={daySessions} />
          </div>
          <ul className="flex flex-col gap-3">
            {daySessions.map((s) => <SessionListRow key={s.id} s={s} showDate={false} />)}
          </ul>
        </div>
      ) : (
        <EmptyState
          title={`No sessions this day${hiddenToday ? " in active classes" : ""}`}
          body={
            hiddenToday
              ? `${hiddenToday} from archived classes ${hiddenToday === 1 ? "is" : "are"} hidden. Use Show archived to see them.`
              : "Pick another day from the week strip."
          }
        />
      )}
    </div>
  );
}
