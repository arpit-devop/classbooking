import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { Actor } from "../actor";
import type { DbOrTx } from "../db";
import { bookings, bookingStatus, classes, members, rooms, sessions, type BookingStatus } from "../db/schema";
import { visibleSessionFilter } from "./access";

export const SORTS = ["booked", "status", "session"] as const;
export type BookingSort = (typeof SORTS)[number];

export type BookingSearch = {
  q?: string;
  classId?: number;
  sessionId?: number;
  status?: BookingStatus;
  sort?: BookingSort;
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

/** Escape LIKE wildcards so a search for "50%" matches literally. */
const likeTerm = (q: string) => `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

/**
 * One page of bookings the actor can see, filtered, sorted and counted in
 * SQL. Nothing is filtered in the browser: the client only ever receives
 * `pageSize` rows plus the totals.
 */
export async function searchBookings(db: DbOrTx, actor: Actor, input: BookingSearch) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, input.pageSize ?? 20));
  const q = input.q?.trim();

  // Everything except the status filter; status counts for the chips use this.
  const base: (SQL | undefined)[] = [
    visibleSessionFilter(actor),
    q ? or(ilike(members.name, likeTerm(q)), ilike(members.email, likeTerm(q))) : undefined,
    input.classId ? eq(sessions.classId, input.classId) : undefined,
    input.sessionId ? eq(bookings.sessionId, input.sessionId) : undefined,
  ];
  const where = and(...base, input.status ? eq(bookings.status, input.status) : undefined);

  const dir = input.dir === "asc" ? asc : desc;
  const orderBy =
    input.sort === "status"
      ? [dir(bookings.status), desc(bookings.createdAt)]
      : input.sort === "session"
        ? [dir(sessions.startsAt), asc(members.name)]
        : [dir(bookings.createdAt)];

  const from = () =>
    db
      .select({
        id: bookings.id,
        status: bookings.status,
        createdAt: bookings.createdAt,
        memberId: members.id,
        memberName: members.name,
        memberEmail: members.email,
        sessionId: sessions.id,
        startsAt: sessions.startsAt,
        durationMin: sessions.durationMin,
        classId: classes.id,
        classTitle: classes.title,
        colorKey: classes.colorKey,
        roomName: rooms.name,
      })
      .from(bookings)
      .innerJoin(members, eq(members.id, bookings.memberId))
      .innerJoin(sessions, eq(sessions.id, bookings.sessionId))
      .innerJoin(classes, eq(classes.id, sessions.classId))
      .innerJoin(rooms, eq(rooms.id, sessions.roomId));

  const [items, [{ total }], statusRows] = await Promise.all([
    from()
      .where(where)
      .orderBy(...orderBy, desc(bookings.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ total: count() })
      .from(bookings)
      .innerJoin(members, eq(members.id, bookings.memberId))
      .innerJoin(sessions, eq(sessions.id, bookings.sessionId))
      .where(where),
    db
      .select({ status: bookings.status, n: sql<number>`count(*)::int` })
      .from(bookings)
      .innerJoin(members, eq(members.id, bookings.memberId))
      .innerJoin(sessions, eq(sessions.id, bookings.sessionId))
      .where(and(...base))
      .groupBy(bookings.status),
  ]);

  const statusCounts = Object.fromEntries(bookingStatus.enumValues.map((s) => [s, 0])) as Record<
    BookingStatus,
    number
  >;
  for (const r of statusRows) statusCounts[r.status] = r.n;

  return { items, total, page, pageSize, statusCounts };
}
