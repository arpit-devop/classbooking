import Link from "next/link";
import { redirect } from "next/navigation";
import { ArchivedToggle } from "@/components/sessions/archived-toggle";
import { SessionListRow } from "@/components/sessions/session-row";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { formatDay, studioDate } from "@/lib/time";
import { pageContext } from "@/server/page";
import { listSessions, splitArchived } from "@/server/services/sessions";

export const metadata = { title: "My sessions · Studio Booking" };

/**
 * Every session where the instructor is primary or co-instructor, in one list.
 * Sessions of archived classes are one click away, with their count on show.
 */
export default async function MySessionsPage({ searchParams }: { searchParams: Promise<{ view?: string; archived?: string }> }) {
  const { actor, db } = await pageContext();
  if (actor.role !== "instructor") redirect("/sessions");
  const { view, archived } = await searchParams;
  const past = view === "past";
  const showArchived = archived === "1";
  const href = (toPast: boolean, withArchived = showArchived) => {
    const q = new URLSearchParams({ ...(toPast && { view: "past" }), ...(withArchived && { archived: "1" }) }).toString();
    return `/my-sessions${q ? `?${q}` : ""}`;
  };
  const now = new Date();
  const all = await listSessions(db, actor, past ? { mine: true, to: now, order: "desc" } : { mine: true, from: now });
  const { visible: sessions, archivedCount } = splitArchived(all, showArchived);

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
            <ArchivedToggle show={showArchived} count={archivedCount} href={href(past, !showArchived)} size="sm" className="h-10" />
            <Link href={href(false)} className={buttonClass(past ? "outline" : "primary", "sm", "h-10")}>Upcoming</Link>
            <Link href={href(true)} className={buttonClass(past ? "primary" : "outline", "sm", "h-10")}>Past</Link>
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
        <EmptyState
          title={`No ${past ? "past" : "upcoming"} sessions${archivedCount ? " in active classes" : ""}`}
          body={
            archivedCount
              ? `${archivedCount} from archived classes ${archivedCount === 1 ? "is" : "are"} hidden. Use Show archived to see them.`
              : "Studio staff assign sessions to instructors."
          }
        />
      )}
    </div>
  );
}
