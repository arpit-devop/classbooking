import { eq, sql, type SQL } from "drizzle-orm";
import { isStaff, type Actor } from "../actor";
import type { DbOrTx } from "../db";
import { sessions } from "../db/schema";
import { forbidden, notFound } from "../errors";

/** Sessions this person teaches, as primary or co-instructor. The one place that rule is written. */
export const taughtBy = (userId: number): SQL => sql`(${sessions.primaryInstructorId} = ${userId} or exists (
  select 1 from session_co_instructors ci
  where ci.session_id = ${sessions.id} and ci.instructor_id = ${userId}))`;

/**
 * Row filter for "sessions this actor may see": everything for staff; for an
 * instructor, sessions where they are primary or a co-instructor. Every list
 * query that touches sessions or bookings applies this on the server.
 */
export function visibleSessionFilter(actor: Actor): SQL | undefined {
  return isStaff(actor) ? undefined : taughtBy(actor.id);
}

async function canSeeSession(db: DbOrTx, actor: Actor, sessionId: number) {
  if (isStaff(actor)) return true;
  const [row] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(sql`${eq(sessions.id, sessionId)} and ${visibleSessionFilter(actor)}`);
  return Boolean(row);
}

/** Throws 404 if the session doesn't exist, 403 if this instructor isn't on it. */
export async function assertCanSeeSession(db: DbOrTx, actor: Actor, sessionId: number) {
  const [exists] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.id, sessionId));
  if (!exists) throw notFound("Session not found.");
  if (!(await canSeeSession(db, actor, sessionId))) {
    throw forbidden("You can only see sessions where you are the primary or a co-instructor.");
  }
}
