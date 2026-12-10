import Link from "next/link";
import { NewClassButton } from "@/components/classes/class-form";
import { FillRing } from "@/components/sessions/discipline";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { CAT } from "@/lib/colors";
import { cn } from "@/lib/cn";
import { isStaff } from "@/server/actor";
import { pageContext } from "@/server/page";
import { listClasses } from "@/server/services/classes";

export const metadata = { title: "Classes · Studio Booking" };

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const { actor, db } = await pageContext();
  const showArchived = (await searchParams).archived === "1";
  const classes = await listClasses(db, { includeArchived: showArchived });
  const staff = isStaff(actor);

  return (
    <div>
      <PageHeader
        title="Classes"
        subtitle={`${classes.length} ${showArchived ? "including archived" : "active"} classes`}
        actions={
          <>
            <Link
              href={showArchived ? "/classes" : "/classes?archived=1"}
              className={buttonClass(showArchived ? "primary" : "outline", "md")}
              aria-pressed={showArchived}
            >
              {showArchived ? "Showing archived" : "Show archived"}
            </Link>
            {staff ? <NewClassButton /> : null}
          </>
        }
      />
      {classes.length ? (
        <ul className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Link
                href={`/classes/${c.id}`}
                className={cn("lift relative block overflow-hidden rounded-lg p-5", CAT[c.colorKey].tint, c.archivedAt && "opacity-70")}
              >
                <span
                  aria-hidden
                  className={cn("absolute -right-10 -bottom-10 h-36 w-36 rounded-full opacity-30", CAT[c.colorKey].vivid)}
                />
                <div className="relative flex items-start justify-between">
                  <FillRing colorKey={c.colorKey} pct={c.fillRate ?? 0} />
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-shell text-small font-bold text-ink-on-shell tabular"
                    style={{ boxShadow: `0 0 0 3px ${CAT[c.colorKey].stroke}` }}
                    title="Average fill rate"
                  >
                    {c.fillRate ?? 0}%
                  </span>
                </div>
                <p className="relative text-stat tabular mt-4">{c.upcomingSessions}</p>
                <p className="relative text-small text-ink-muted">upcoming sessions</p>
                <p className="relative text-h3 mt-4">{c.title}</p>
                <p className="relative text-small text-ink-muted">
                  {c.discipline} · {c.defaultDurationMin} min · {c.defaultCapacity} spots
                  {c.archivedAt ? " · Archived" : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No classes yet" body="Create the first class, then schedule its sessions." action={staff ? <NewClassButton /> : undefined} />
      )}
    </div>
  );
}
