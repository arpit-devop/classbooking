import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { CapacityColumns } from "@/components/sessions/capacity-columns";
import { SessionListRow } from "@/components/sessions/session-row";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { addDays, formatDay, formatPlainDate, isoWeekday, studioDate, studioInstant, todayInStudio } from "@/lib/time";
import { pageContext } from "@/server/page";
import { listSessions } from "@/server/services/sessions";

export const metadata = { title: "Schedule · Studio Booking" };

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { actor, db } = await pageContext();
  const today = todayInStudio();
  const raw = (await searchParams).date;
  const selected = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : today;
  const monday = addDays(selected, 1 - isoWeekday(selected));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  // One query for the week (scoped to the instructor's own sessions server-side).
  const week = await listSessions(db, actor, {
    from: studioInstant(monday, "00:00"),
    to: studioInstant(addDays(monday, 7), "00:00"),
  });
  const byDay = new Map<string, typeof week>();
  for (const s of week) {
    const d = studioDate(new Date(s.startsAt));
    byDay.set(d, [...(byDay.get(d) ?? []), s]);
  }
  const daySessions = byDay.get(selected) ?? [];

  return (
    <div>
      <PageHeader
        title={actor.role === "staff" ? "Sessions" : "Schedule"}
        subtitle={`${actor.role === "staff" ? "All rooms" : "Your sessions"} · week of ${formatPlainDate(monday)}`}
        actions={
          selected !== today ? (
            <Link href="/sessions" className={buttonClass("outline")}>Today</Link>
          ) : undefined
        }
      />

      <div className="mb-8 flex items-center gap-2">
        <Link href={`/sessions?date=${addDays(monday, -7)}`} aria-label="Previous week" className={buttonClass("secondary", "md", "w-11 px-0")}>
          <ChevronLeft size={20} aria-hidden />
        </Link>
        <ol className="flex flex-1 justify-between gap-2 overflow-x-auto">
          {days.map((d, i) => {
            const active = d === selected;
            const has = byDay.has(d);
            return (
              <li key={d}>
                <Link
                  href={`/sessions?date=${d}`}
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
        <Link href={`/sessions?date=${addDays(monday, 7)}`} aria-label="Next week" className={buttonClass("secondary", "md", "w-11 px-0")}>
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
        <EmptyState title="No sessions this day" body="Pick another day from the week strip." />
      )}
    </div>
  );
}
