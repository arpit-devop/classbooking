import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ClassActions } from "@/components/classes/class-actions";
import { DisciplineIconChip } from "@/components/sessions/discipline";
import { SessionListRow } from "@/components/sessions/session-row";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { CAT } from "@/lib/colors";
import { cn } from "@/lib/cn";
import { todayInStudio } from "@/lib/time";
import { isStaff } from "@/server/actor";
import { load, pageContext } from "@/server/page";
import { getClass } from "@/server/services/classes";
import { listInstructors, listRooms, listSessions } from "@/server/services/sessions";
import { parseId } from "@/server/http";

export default async function ClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { actor, db } = await pageContext();
  const id = Number((await params).id);
  const view = (await searchParams).view === "past" ? "past" : "upcoming";
  const { data: cls } = await load(() => getClass(db, parseId(String(id))));
  if (!cls) return null;

  const now = new Date();
  const [sessions, rooms, instructors] = await Promise.all([
    listSessions(db, actor, view === "past" ? { classId: id, to: now, order: "desc" } : { classId: id, from: now }),
    listRooms(db),
    listInstructors(db),
  ]);
  const staff = isStaff(actor);

  return (
    <div>
      <Link href="/classes" className="text-small text-ink-muted inline-flex items-center gap-1 hover:underline mb-4">
        <ChevronLeft size={16} aria-hidden /> All classes
      </Link>
      <div className={cn("relative mb-8 overflow-hidden rounded-lg p-6", CAT[cls.colorKey].tint)}>
        <span aria-hidden className={cn("absolute -right-12 -bottom-16 h-48 w-48 rounded-full opacity-30", CAT[cls.colorKey].vivid)} />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <DisciplineIconChip colorKey={cls.colorKey} size={56} onTint />
            <div>
              <p className="text-overline text-ink-muted">{cls.discipline}{cls.archivedAt ? " · Archived" : ""}</p>
              <h1 className="text-h1">{cls.title}</h1>
              <p className="text-small text-ink-muted mt-1">
                Defaults: {cls.defaultDurationMin} min · {cls.defaultCapacity} spots
              </p>
              {cls.description ? <p className="text-body mt-3 max-w-xl">{cls.description}</p> : null}
            </div>
          </div>
          {staff ? (
            <ClassActions
              classId={cls.id}
              archived={!!cls.archivedAt}
              values={{
                title: cls.title,
                description: cls.description,
                discipline: cls.discipline,
                colorKey: cls.colorKey,
                defaultDurationMin: cls.defaultDurationMin,
                defaultCapacity: cls.defaultCapacity,
              }}
              rooms={rooms.map((r) => ({ id: r.id, name: r.name }))}
              instructors={instructors.map((i) => ({ id: i.id, name: i.name }))}
              today={todayInStudio()}
            />
          ) : null}
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2">
        {(["upcoming", "past"] as const).map((v) => (
          <Link
            key={v}
            href={`/classes/${id}${v === "past" ? "?view=past" : ""}`}
            aria-current={view === v ? "page" : undefined}
            className={buttonClass(view === v ? "primary" : "outline", "sm", "h-10 capitalize")}
          >
            {v}
          </Link>
        ))}
        <span className="text-small text-ink-muted ml-2">{sessions.length} sessions</span>
      </div>
      {sessions.length ? (
        <ul className="flex flex-col gap-3">
          {sessions.map((s) => <SessionListRow key={s.id} s={s} />)}
        </ul>
      ) : (
        <EmptyState
          title={view === "past" ? "No past sessions" : "No upcoming sessions"}
          body={staff && !cls.archivedAt ? "Add a session or generate a weekly schedule." : undefined}
        />
      )}
    </div>
  );
}
