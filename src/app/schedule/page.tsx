import { ChevronLeft, ChevronRight, MapPin, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import { DisciplineIconChip } from "@/components/sessions/discipline";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import {
  addDays,
  formatDay,
  formatPlainDate,
  formatTimeRange,
  isoWeekday,
  isPlainDate,
  studioDate,
  studioInstant,
  todayInStudio,
} from "@/lib/time";
import { getDb } from "@/server/db";
import { getPublicSchedule, type PublicSession } from "@/server/services/public";

export const metadata: Metadata = {
  title: "Class schedule · Studio Booking",
  description: "Upcoming classes at the studio, with times, rooms, instructors and spots left.",
};

const WEEKS_AHEAD = 12;
const mondayOf = (d: string) => addDays(d, 1 - isoWeekday(d));
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Open to everyone: upcoming classes for one week, and no member details. */
export default async function PublicSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[]; type?: string | string[] }>;
}) {
  const q = await searchParams;
  const week = one(q.week);
  const type = one(q.type);
  const today = todayInStudio();
  const thisWeek = mondayOf(today);
  const lastWeek = addDays(thisWeek, WEEKS_AHEAD * 7);
  const asked = isPlainDate(week) ? mondayOf(week) : thisWeek;
  const monday = asked < thisWeek ? thisWeek : asked > lastWeek ? lastWeek : asked;

  const all = await getPublicSchedule(getDb(), {
    from: studioInstant(monday, "00:00"),
    to: studioInstant(addDays(monday, 7), "00:00"),
  });
  const types = [...new Set([...all.map((s) => s.discipline), ...(type ? [type] : [])])].sort();
  const sessions = type ? all.filter((s) => s.discipline === type) : all;
  const days = new Map<string, PublicSession[]>();
  for (const s of sessions) {
    const d = studioDate(s.startsAt);
    days.set(d, [...(days.get(d) ?? []), s]);
  }

  const href = (w: string, t = type) => `/schedule?${new URLSearchParams({ week: w, ...(t && { type: t }) })}`;
  const arrow = buttonClass("secondary", "md", "w-11 px-0");

  return (
    <PublicShell action={<Link href="/login" className={buttonClass("secondary", "sm", "h-10")}>Staff sign in</Link>}>
      <PageHeader
        title="Class schedule"
        subtitle={`${formatPlainDate(monday)} to ${formatPlainDate(addDays(monday, 6))} · to book, contact the studio`}
        actions={
          <>
            {monday > thisWeek ? (
              <Link href={href(addDays(monday, -7))} aria-label="Previous week" className={arrow}>
                <ChevronLeft size={20} aria-hidden />
              </Link>
            ) : null}
            {monday < lastWeek ? (
              <Link href={href(addDays(monday, 7))} aria-label="Next week" className={arrow}>
                <ChevronRight size={20} aria-hidden />
              </Link>
            ) : null}
          </>
        }
      />

      {types.length > 1 || type ? (
        <nav aria-label="Class type" className="mb-8 flex flex-wrap gap-2">
          {["", ...types].map((t) => {
            const active = t === (type ?? "");
            return (
              <Link
                key={t}
                href={href(monday, t)}
                aria-current={active ? "true" : undefined}
                className={buttonClass(active ? "primary" : "outline", "sm", "h-10")}
              >
                {t || "All classes"}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {sessions.length ? (
        <div className="flex flex-col gap-8">
          {[...days.entries()].map(([day, list]) => (
            <section key={day}>
              <h2 className="text-h2 mb-3">{day === today ? "Today" : formatDay(list[0].startsAt)}</h2>
              <ul className="flex flex-col gap-3">
                {list.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-4 rounded-md bg-surface-muted px-5 py-4">
                    <DisciplineIconChip colorKey={s.colorKey} />
                    <div className="min-w-0 flex-1 basis-48">
                      <h3 className="text-h3">{s.classTitle}</h3>
                      <p className="text-small text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="tabular">{formatTimeRange(s.startsAt, s.durationMin)}</span>
                        <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden /> {s.roomName}</span>
                        <span className="inline-flex items-center gap-1"><User size={14} aria-hidden /> {s.instructorName}</span>
                      </p>
                      {s.description ? <p className="text-small mt-1">{s.description}</p> : null}
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-caption font-semibold tabular whitespace-nowrap",
                        s.spotsLeft ? "bg-surface text-ink" : "bg-accent-tint text-accent-on-tint",
                      )}
                    >
                      {s.spotsLeft ? `${s.spotsLeft} spot${s.spotsLeft === 1 ? "" : "s"} left` : "Full · waitlist open"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          title={type ? `No upcoming ${type} classes this week` : "No upcoming classes this week"}
          body={monday < lastWeek ? "Try the next week." : undefined}
          action={
            monday < lastWeek ? (
              <Link href={href(addDays(monday, 7))} className={buttonClass("primary")}>Next week</Link>
            ) : undefined
          }
        />
      )}
    </PublicShell>
  );
}
