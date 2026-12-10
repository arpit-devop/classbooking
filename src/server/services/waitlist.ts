import { and, asc, eq } from "drizzle-orm";
import type { DbOrTx } from "../db";
import { bookings } from "../db/schema";

export type WaitlistPlace = { position: number; of: number };

/** The order people are promoted in: earliest waitlisted booking first. */
export const waitlistOrder = [asc(bookings.createdAt), asc(bookings.id)];

/**
 * Each waitlisted booking's place in line for one session, worked out on every
 * read so it can't go stale. Callers check the viewer may see the session.
 */
export async function waitlistPositions(db: DbOrTx, sessionId: number): Promise<Map<number, WaitlistPlace>> {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.sessionId, sessionId), eq(bookings.status, "waitlisted")))
    .orderBy(...waitlistOrder);
  return new Map(rows.map((r, i) => [r.id, { position: i + 1, of: rows.length }]));
}
