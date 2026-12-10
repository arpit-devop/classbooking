import { ChevronDown, ChevronUp } from "lucide-react";
import Link from "next/link";
import { ClassSessionFilters, SearchField } from "@/components/bookings/booking-filters";
import { DisciplineDot } from "@/components/sessions/discipline";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { formatSessionStart, formatTimestamp } from "@/lib/time";
import type { BookingStatus } from "@/server/db/schema";
import { STATUS_LABEL } from "@/server/domain/booking-rules";
import { isStaff } from "@/server/actor";
import { pageContext } from "@/server/page";
import { searchBookings, type BookingSort } from "@/server/services/booking-search";
import { listClasses } from "@/server/services/classes";
import { listSessions } from "@/server/services/sessions";
import { bookingQuery, queryObject } from "@/server/validation";

export const metadata = { title: "Bookings · Studio Booking" };

const CHIPS: (BookingStatus | null)[] = [null, "booked", "waitlisted", "attended", "no_show", "cancelled"];

type Params = Record<string, string | undefined>;

function href(current: Params, changes: Params) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...changes })) if (v) next.set(k, v);
  const s = next.toString();
  return `/bookings${s ? `?${s}` : ""}`;
}

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { actor, db } = await pageContext();
  const raw = await searchParams;
  const parsed = bookingQuery.safeParse(queryObject(raw));
  const query = parsed.success ? parsed.data : {};
  const current: Params = Object.fromEntries(
    Object.entries(queryObject(raw)).map(([k, v]) => [k, String(v)]),
  );

  const [result, classes, classSessions] = await Promise.all([
    searchBookings(db, actor, { pageSize: 20, ...query }),
    listClasses(db, { includeArchived: true }),
    query.classId ? listSessions(db, actor, { classId: query.classId, order: "desc" }) : Promise.resolve([]),
  ]);
  const { items, total, page, pageSize, statusCounts } = result;
  const sort: BookingSort = query.sort ?? "booked";
  const dir = query.dir ?? "desc";
  const first = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(total, page * pageSize);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const allCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  const SortHeader = ({ col, label }: { col: BookingSort; label: string }) => {
    const active = sort === col;
    const nextDir = active && dir === "desc" ? "asc" : "desc";
    return (
      <th className="px-4 py-3" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
        <Link
          href={href(current, { sort: col, dir: nextDir, page: undefined })}
          className={cn("inline-flex items-center gap-1 hover:text-ink", active && "text-primary-strong")}
        >
          {label}
          {active && dir === "asc" ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden className={active ? "" : "opacity-40"} />}
        </Link>
      </th>
    );
  };

  return (
    <div>
      <PageHeader
        title="Bookings"
        subtitle={isStaff(actor) ? "Every booking across the studio." : "Bookings on sessions you teach."}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchField label="Search bookings by member name or email" />
        <ClassSessionFilters
          classes={classes.map((c) => ({ id: c.id, title: c.title }))}
          sessions={classSessions.map((s) => ({ id: s.id, label: formatSessionStart(s.startsAt) }))}
        />
      </div>

      <nav aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        {CHIPS.map((s) => {
          const active = (query.status ?? null) === s;
          const n = s ? statusCounts[s] : allCount;
          return (
            <Link
              key={s ?? "all"}
              href={href(current, { status: s ?? undefined, page: undefined })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press inline-flex h-10 items-center gap-2 rounded-full px-4 text-small font-semibold transition-colors",
                active ? "bg-shell text-ink-on-shell" : "border-[1.5px] border-ink bg-surface text-ink hover:bg-surface-muted",
              )}
            >
              {s ? STATUS_LABEL[s] : "All"}
              <span className="text-caption tabular opacity-80">{n}</span>
            </Link>
          );
        })}
      </nav>

      {!parsed.success ? <div className="mb-4"><ErrorBanner message="Some filters in the address were invalid and were ignored." /></div> : null}

      {items.length ? (
        <div className="overflow-x-auto rounded-lg bg-surface">
          <table className="w-full min-w-[860px] text-small">
            <thead>
              <tr className="text-overline text-ink-muted text-left">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Class</th>
                <SortHeader col="session" label="Session" />
                <SortHeader col="status" label="Status" />
                <SortHeader col="booked" label="Booked at" />
              </tr>
            </thead>
            <tbody className="stagger">
              {items.map((b) => (
                <tr key={b.id} className="h-14 border-t border-border hover:bg-surface-muted">
                  <td className="px-4 py-2">
                    <Link href={`/bookings/${b.id}`} className="font-semibold hover:underline">{b.memberName}</Link>
                    <p className="text-caption text-ink-muted">{b.memberEmail}</p>
                  </td>
                  <td className="px-4 py-2">
                    <span className="inline-flex items-center gap-2">
                      <DisciplineDot colorKey={b.colorKey} /> {b.classTitle}
                    </span>
                  </td>
                  <td className="px-4 py-2 tabular">
                    <Link href={`/sessions/${b.sessionId}`} className="hover:underline">{formatSessionStart(b.startsAt)}</Link>
                    <p className="text-caption text-ink-muted">{b.roomName}</p>
                  </td>
                  <td className="px-4 py-2"><StatusBadge status={b.status} /></td>
                  <td className="px-4 py-2 tabular text-ink-muted">{formatTimestamp(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No bookings match" body="Try a different search or clear the filters." />
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-ink-muted tabular" aria-live="polite">
          {total ? `Showing ${first}–${last} of ${total}` : "No results"}
        </p>
        <div className="flex items-center gap-2">
          <Link
            aria-disabled={page <= 1}
            href={href(current, { page: String(page - 1) })}
            className={buttonClass("outline", "sm", cn("h-10", page <= 1 && "pointer-events-none opacity-40"))}
          >
            Previous
          </Link>
          <span className="text-small tabular text-ink-muted">Page {page} of {pages}</span>
          <Link
            aria-disabled={page >= pages}
            href={href(current, { page: String(page + 1) })}
            className={buttonClass("outline", "sm", cn("h-10", page >= pages && "pointer-events-none opacity-40"))}
          >
            Next
          </Link>
        </div>
      </div>
    </div>
  );
}
