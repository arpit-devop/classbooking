import Link from "next/link";
import { redirect } from "next/navigation";
import { SessionListRow } from "@/components/sessions/session-row";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { formatDay, studioDate } from "@/lib/time";
import { pageContext } from "@/server/page";
import { listSessions } from "@/server/services/sessions";

export const metadata = { title: "My sessions · Studio Booking" };

/** Every session where the instructor is primary or co-instructor, in one list. */
export default async function MySessionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { actor, db } = await pageContext();
  if (actor.role !== "instructor") redirect("/sessions");
  const past = (await searchParams).view === "past";
  const now = new Date();
  const sessions = await listSessions(db, actor, past ? { mine: true, to: now, order: "desc" } : { mine: true, from: now });

  const groups = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const d = studioDate(new Date(s.startsAt));
    groups.set(d, [...(groups.get(d) ?? []), s]);
  }

  return (
    <div>
      <PageHeader
        title="My sessions"
        subtitle="Sessions where you are the primary instructor or a co-instructor."
        actions={
          <>
            <Link href="/my-sessions" className={buttonClass(past ? "outline" : "primary", "sm", "h-10")}>Upcoming</Link>
            <Link href="/my-sessions?view=past" className={buttonClass(past ? "primary" : "outline", "sm", "h-10")}>Past</Link>
          </>
        }
      />
      {sessions.length ? (
        <div className="flex flex-col gap-8">
          {[...groups.entries()].map(([day, list]) => (
            <section key={day}>
              <h2 className="text-overline text-ink-muted mb-3">{formatDay(new Date(list[0].startsAt))}</h2>
              <ul className="flex flex-col gap-3">
                {list.map((s) => <SessionListRow key={s.id} s={s} showDate={false} viewerId={actor.id} />)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title={past ? "No past sessions" : "No upcoming sessions"} body="Studio staff assign sessions to instructors." />
      )}
    </div>
  );
}
