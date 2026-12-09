import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { assertStaff, type Actor } from "../actor";
import type { DbOrTx } from "../db";
import { classes, type ColorKey } from "../db/schema";
import { notFound } from "../errors";

// Written out in full: Drizzle leaves columns unqualified in a join-less query,
// and an unqualified "id" inside these subqueries would bind to sessions.id.
const CLASS_ID = sql.raw(`"classes"."id"`);

export type ClassInput = {
  title: string;
  description: string;
  discipline: string;
  colorKey: ColorKey;
  defaultDurationMin: number;
  defaultCapacity: number;
};

/**
 * Classes with simple stats: how many upcoming sessions, and the average fill
 * rate (booked + attended + no-show over capacity) across all their sessions.
 */
export async function listClasses(db: DbOrTx, opts: { includeArchived?: boolean } = {}) {
  const rows = await db
    .select({
      id: classes.id,
      title: classes.title,
      description: classes.description,
      discipline: classes.discipline,
      colorKey: classes.colorKey,
      defaultDurationMin: classes.defaultDurationMin,
      defaultCapacity: classes.defaultCapacity,
      archivedAt: classes.archivedAt,
      upcomingSessions: sql<number>`(
        select count(*)::int from sessions s where s.class_id = ${CLASS_ID} and s.starts_at > now())`,
      totalSessions: sql<number>`(select count(*)::int from sessions s where s.class_id = ${CLASS_ID})`,
      fillRate: sql<number | null>`(
        select round(avg(least(1.0, coalesce(b.taken, 0)::numeric / s.capacity)) * 100)::int
        from sessions s
        left join lateral (
          select count(*) as taken from bookings b
          where b.session_id = s.id and b.status in ('booked', 'attended', 'no_show')
        ) b on true
        where s.class_id = ${CLASS_ID})`,
    })
    .from(classes)
    .where(opts.includeArchived ? undefined : isNull(classes.archivedAt))
    .orderBy(asc(classes.title));
  return rows;
}

export async function getClass(db: DbOrTx, id: number) {
  const [row] = await db.select().from(classes).where(eq(classes.id, id));
  if (!row) throw notFound("Class not found.");
  return row;
}

export async function createClass(db: DbOrTx, actor: Actor, input: ClassInput) {
  assertStaff(actor, "create classes");
  const [row] = await db.insert(classes).values(input).returning();
  return row;
}

export async function updateClass(db: DbOrTx, actor: Actor, id: number, input: Partial<ClassInput>) {
  assertStaff(actor, "edit classes");
  const [row] = await db.update(classes).set(input).where(eq(classes.id, id)).returning();
  if (!row) throw notFound("Class not found.");
  return row;
}

/** Archiving only stamps archived_at: sessions and bookings are untouched. */
export async function setClassArchived(db: DbOrTx, actor: Actor, id: number, archived: boolean) {
  assertStaff(actor, archived ? "archive classes" : "restore classes");
  const [row] = await db
    .update(classes)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(eq(classes.id, id)))
    .returning();
  if (!row) throw notFound("Class not found.");
  return row;
}
