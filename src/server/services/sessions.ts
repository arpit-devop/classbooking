import { and, asc, desc, eq, gte, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import {
  addDays,
  daysBetween,
  formatDay,
  formatTimeRange,
  isoWeekday,
  studioInstant,
} from "@/lib/time";
import { assertStaff, type Actor } from "../actor";
import type { DbOrTx, Tx } from "../db";
import {
  bookings,
  classes,
  rooms,
  sessionCoInstructors,
  sessions,
  users,
} from "../db/schema";
import { badRequest, conflict, notFound, unprocessable } from "../errors";
import { assertCanSeeSession, visibleSessionFilter } from "./access";
import { lockSession, promoteFromWaitlist } from "./bookings";

// ---------------------------------------------------------------------------
// Conflict detection
// ---------------------------------------------------------------------------

export type Slot = {
  startsAt: Date;
  durationMin: number;
  roomId: number;
  instructorIds: number[];
  excludeSessionId?: number;
};

/**
 * Sessions that overlap `slot` in time AND share its room or any of its
 * instructors (as primary or co-instructor). Two windows overlap when
 * startA < endB and startB < endA, so back-to-back sessions are fine.
 */
export async function findConflicts(db: DbOrTx, slot: Slot): Promise<string[]> {
  const end = new Date(slot.startsAt.getTime() + slot.durationMin * 60_000);
  const ids = slot.instructorIds.length ? slot.instructorIds : [-1];
  const idList = sql.join(ids.map((id) => sql`${id}`), sql`, `);
  const rows = await db
    .select({
      id: sessions.id,
      startsAt: sessions.startsAt,
      durationMin: sessions.durationMin,
      roomId: sessions.roomId,
      roomName: rooms.name,
      classTitle: classes.title,
      primaryId: sessions.primaryInstructorId,
      busyInstructors: sql<string[]>`array(
        select u.name from users u
        where u.id in (${idList})
          and (u.id = ${sessions.primaryInstructorId} or exists (
            select 1 from session_co_instructors ci
            where ci.session_id = ${sessions.id} and ci.instructor_id = u.id)))`,
    })
    .from(sessions)
    .innerJoin(rooms, eq(rooms.id, sessions.roomId))
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .where(
      and(
        lt(sessions.startsAt, end),
        sql`${sessions.startsAt} + make_interval(mins => ${sessions.durationMin}) > ${slot.startsAt}`,
        slot.excludeSessionId ? ne(sessions.id, slot.excludeSessionId) : undefined,
      ),
    );

  const reasons: string[] = [];
  for (const r of rows) {
    const when = `${formatTimeRange(r.startsAt, r.durationMin)} (${r.classTitle})`;
    if (r.roomId === slot.roomId) reasons.push(`${r.roomName} already booked ${when}`);
    for (const name of r.busyInstructors) reasons.push(`${name} already teaching ${when}`);
  }
  return reasons;
}

/**
 * One transaction-scoped lock for every schedule change. Conflict checks read
 * then write, so without it two concurrent requests could both see a free room
 * and both take it. Schedule edits are rare, so serialising them costs nothing.
 */
async function lockSchedule(tx: Tx) {
  await tx.execute(sql`select pg_advisory_xact_lock(724001)`);
}

async function assertInstructor(db: DbOrTx, userId: number) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || u.role !== "instructor") throw unprocessable("Choose an instructor account.");
  if (u.deactivatedAt) throw unprocessable(`${u.name}'s account is deactivated. Choose another instructor.`);
  return u;
}

async function assertRoom(db: DbOrTx, roomId: number) {
  const [r] = await db.select().from(rooms).where(eq(rooms.id, roomId));
  if (!r) throw unprocessable("Choose a room.");
  return r;
}

async function coInstructorIds(db: DbOrTx, sessionId: number) {
  const rows = await db
    .select({ id: sessionCoInstructors.instructorId })
    .from(sessionCoInstructors)
    .where(eq(sessionCoInstructors.sessionId, sessionId));
  return rows.map((r) => r.id);
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

const sessionColumns = {
  id: sessions.id,
  startsAt: sessions.startsAt,
  durationMin: sessions.durationMin,
  capacity: sessions.capacity,
  classId: classes.id,
  classTitle: classes.title,
  discipline: classes.discipline,
  colorKey: classes.colorKey,
  classArchived: sql<boolean>`${classes.archivedAt} is not null`,
  roomId: rooms.id,
  roomName: rooms.name,
  primaryInstructorId: sessions.primaryInstructorId,
  instructorName: users.name,
  coInstructorNames: sql<string[]>`array(
    select u.name from session_co_instructors ci join users u on u.id = ci.instructor_id
    where ci.session_id = ${sessions.id} order by u.name)`,
  bookedCount: sql<number>`(select count(*)::int from bookings b
    where b.session_id = ${sessions.id} and b.status in ('booked', 'attended', 'no_show'))`,
  waitlistedCount: sql<number>`(select count(*)::int from bookings b
    where b.session_id = ${sessions.id} and b.status = 'waitlisted')`,
  attendedCount: sql<number>`(select count(*)::int from bookings b
    where b.session_id = ${sessions.id} and b.status = 'attended')`,
};

export type SessionRow = Awaited<ReturnType<typeof listSessions>>[number];

export async function listSessions(
  db: DbOrTx,
  actor: Actor,
  opts: { classId?: number; from?: Date; to?: Date; mine?: boolean; order?: "asc" | "desc" } = {},
) {
  const filters: (SQL | undefined)[] = [
    visibleSessionFilter(actor),
    opts.classId ? eq(sessions.classId, opts.classId) : undefined,
    opts.from ? gte(sessions.startsAt, opts.from) : undefined,
    opts.to ? lt(sessions.startsAt, opts.to) : undefined,
  ];
  if (opts.mine) {
    filters.push(
      or(
        eq(sessions.primaryInstructorId, actor.id),
        sql`exists (select 1 from session_co_instructors ci
          where ci.session_id = ${sessions.id} and ci.instructor_id = ${actor.id})`,
      ),
    );
  }
  return db
    .select(sessionColumns)
    .from(sessions)
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .innerJoin(rooms, eq(rooms.id, sessions.roomId))
    .innerJoin(users, eq(users.id, sessions.primaryInstructorId))
    .where(and(...filters))
    .orderBy(opts.order === "desc" ? desc(sessions.startsAt) : asc(sessions.startsAt));
}

/**
 * Split off sessions whose class is archived. Default lists leave them out but
 * say how many there are, so a session that still has members booked on it is
 * never hidden without a trace.
 */
export function splitArchived<T extends { classArchived: boolean }>(rows: T[], showArchived: boolean) {
  const archivedCount = rows.filter((r) => r.classArchived).length;
  return { visible: showArchived ? rows : rows.filter((r) => !r.classArchived), archivedCount };
}

export async function getSession(db: DbOrTx, actor: Actor, id: number) {
  await assertCanSeeSession(db, actor, id);
  const [row] = await db
    .select(sessionColumns)
    .from(sessions)
    .innerJoin(classes, eq(classes.id, sessions.classId))
    .innerJoin(rooms, eq(rooms.id, sessions.roomId))
    .innerJoin(users, eq(users.id, sessions.primaryInstructorId))
    .where(eq(sessions.id, id));
  if (!row) throw notFound("Session not found.");
  const coInstructors = await db
    .select({ id: users.id, name: users.name })
    .from(sessionCoInstructors)
    .innerJoin(users, eq(users.id, sessionCoInstructors.instructorId))
    .where(eq(sessionCoInstructors.sessionId, id))
    .orderBy(asc(users.name));
  return { ...row, coInstructors };
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export type SessionInput = {
  classId: number;
  date: string; // YYYY-MM-DD, studio-local
  time: string; // HH:mm, studio-local
  durationMin?: number;
  capacity?: number;
  roomId: number;
  primaryInstructorId: number;
};

export async function createSession(db: DbOrTx, actor: Actor, input: SessionInput) {
  assertStaff(actor, "schedule sessions");
  return db.transaction(async (tx) => {
    const [cls] = await tx.select().from(classes).where(eq(classes.id, input.classId));
    if (!cls) throw notFound("Class not found.");
    if (cls.archivedAt) throw unprocessable("Restore this class before scheduling new sessions.");
    await assertInstructor(tx, input.primaryInstructorId);
    await assertRoom(tx, input.roomId);

    const values = {
      classId: cls.id,
      startsAt: studioInstant(input.date, input.time),
      durationMin: input.durationMin ?? cls.defaultDurationMin,
      capacity: input.capacity ?? cls.defaultCapacity,
      roomId: input.roomId,
      primaryInstructorId: input.primaryInstructorId,
    };
    await lockSchedule(tx);
    const conflicts = await findConflicts(tx, { ...values, instructorIds: [values.primaryInstructorId] });
    if (conflicts.length) throw conflict(`Can't schedule: ${conflicts[0]}.`);
    const [row] = await tx.insert(sessions).values(values).returning();
    return row;
  });
}

export async function updateSession(
  db: DbOrTx,
  actor: Actor,
  id: number,
  input: Partial<Omit<SessionInput, "classId">>,
) {
  assertStaff(actor, "edit sessions");
  return db.transaction(async (tx) => {
    const current = await lockSession(tx, id);
    // Only checked when it changes, so a session still held by a deactivated instructor stays editable.
    if (input.primaryInstructorId && input.primaryInstructorId !== current.primaryInstructorId) {
      await assertInstructor(tx, input.primaryInstructorId);
    }
    if (input.roomId) await assertRoom(tx, input.roomId);

    const startsAt =
      input.date && input.time ? studioInstant(input.date, input.time) : current.startsAt;
    const next = {
      startsAt,
      durationMin: input.durationMin ?? current.durationMin,
      capacity: input.capacity ?? current.capacity,
      roomId: input.roomId ?? current.roomId,
      primaryInstructorId: input.primaryInstructorId ?? current.primaryInstructorId,
    };

    const coIds = await coInstructorIds(tx, id);
    if (coIds.includes(next.primaryInstructorId)) {
      throw unprocessable("That instructor is a co-instructor on this session; remove them first.");
    }

    const [{ taken }] = await tx
      .select({ taken: sql<number>`count(*)::int` })
      .from(bookings)
      .where(and(eq(bookings.sessionId, id), sql`${bookings.status} in ('booked', 'attended', 'no_show')`));
    if (next.capacity < taken) {
      throw unprocessable(
        `Capacity can't go below the ${taken} members already booked. Cancel bookings first.`,
      );
    }

    await lockSchedule(tx);
    const conflicts = await findConflicts(tx, {
      ...next,
      instructorIds: [next.primaryInstructorId, ...coIds],
      excludeSessionId: id,
    });
    if (conflicts.length) throw conflict(`Can't save: ${conflicts[0]}.`);

    const [row] = await tx.update(sessions).set(next).where(eq(sessions.id, id)).returning();
    // Raising capacity frees spots: fill them from the waitlist straight away.
    const promoted =
      next.capacity > current.capacity
        ? await promoteFromWaitlist(tx, row, actor, "capacity was raised.")
        : [];
    return { session: row, promoted };
  });
}

/**
 * Sessions with any bookings can't be deleted: their booking history is
 * permanent and must keep pointing at a real session.
 */
export async function deleteSession(db: DbOrTx, actor: Actor, id: number) {
  assertStaff(actor, "delete sessions");
  return db.transaction(async (tx) => {
    await lockSession(tx, id);
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(bookings)
      .where(eq(bookings.sessionId, id));
    if (n > 0) {
      throw conflict(
        `This session has ${n} booking${n === 1 ? "" : "s"} with history, so it can't be deleted. Edit it instead.`,
      );
    }
    await tx.delete(sessions).where(eq(sessions.id, id));
  });
}

export async function addCoInstructor(db: DbOrTx, actor: Actor, sessionId: number, instructorId: number) {
  assertStaff(actor, "add co-instructors");
  return db.transaction(async (tx) => {
    const s = await lockSession(tx, sessionId);
    const u = await assertInstructor(tx, instructorId);
    if (s.primaryInstructorId === instructorId) {
      throw unprocessable(`${u.name} is already the primary instructor.`);
    }
    if ((await coInstructorIds(tx, sessionId)).includes(instructorId)) {
      throw conflict(`${u.name} is already a co-instructor on this session.`);
    }
    await lockSchedule(tx);
    const conflicts = await findConflicts(tx, {
      startsAt: s.startsAt,
      durationMin: s.durationMin,
      roomId: -1, // the room is already this session's; only the instructor matters
      instructorIds: [instructorId],
      excludeSessionId: sessionId,
    });
    if (conflicts.length) throw conflict(`Can't add: ${conflicts[0]}.`);
    await tx.insert(sessionCoInstructors).values({ sessionId, instructorId });
  });
}

export async function removeCoInstructor(db: DbOrTx, actor: Actor, sessionId: number, instructorId: number) {
  assertStaff(actor, "remove co-instructors");
  const removed = await db
    .delete(sessionCoInstructors)
    .where(and(eq(sessionCoInstructors.sessionId, sessionId), eq(sessionCoInstructors.instructorId, instructorId)))
    .returning();
  if (!removed.length) throw notFound("That instructor isn't a co-instructor on this session.");
}

// ---------------------------------------------------------------------------
// Recurring generation
// ---------------------------------------------------------------------------

export type GenerateInput = {
  classId: number;
  primaryInstructorId: number;
  roomId: number;
  weekdays: number[]; // ISO: 1 = Monday ... 7 = Sunday
  time: string;
  durationMin?: number;
  capacity?: number;
  fromDate: string;
  toDate: string;
};

export type GenerateResult = {
  created: { id: number; date: string; label: string }[];
  skipped: { date: string; label: string; reason: string }[];
};

const MAX_RANGE_DAYS = 183;

/**
 * Create one session per matching weekday in the range. Partial success by
 * design: dates that clash with the room or instructor are skipped and
 * reported; the rest are created. All in one transaction, so sessions created
 * earlier in the run count as conflicts for later dates too.
 */
export async function generateSessions(
  db: DbOrTx,
  actor: Actor,
  input: GenerateInput,
): Promise<GenerateResult> {
  assertStaff(actor, "generate sessions");
  if (input.toDate < input.fromDate) throw badRequest("The end date is before the start date.");
  if (daysBetween(input.fromDate, input.toDate) > MAX_RANGE_DAYS) {
    throw badRequest("Generate at most six months at a time.");
  }
  if (!input.weekdays.length) throw badRequest("Pick at least one weekday.");

  return db.transaction(async (tx) => {
    const [cls] = await tx.select().from(classes).where(eq(classes.id, input.classId));
    if (!cls) throw notFound("Class not found.");
    if (cls.archivedAt) throw unprocessable("Restore this class before scheduling new sessions.");
    await assertInstructor(tx, input.primaryInstructorId);
    await assertRoom(tx, input.roomId);
    await lockSchedule(tx);

    const durationMin = input.durationMin ?? cls.defaultDurationMin;
    const capacity = input.capacity ?? cls.defaultCapacity;
    const result: GenerateResult = { created: [], skipped: [] };

    for (let date = input.fromDate; date <= input.toDate; date = addDays(date, 1)) {
      if (!input.weekdays.includes(isoWeekday(date))) continue;
      const startsAt = studioInstant(date, input.time);
      const label = `${formatDay(startsAt)} · ${formatTimeRange(startsAt, durationMin)}`;
      const reasons = await findConflicts(tx, {
        startsAt,
        durationMin,
        roomId: input.roomId,
        instructorIds: [input.primaryInstructorId],
      });
      if (reasons.length) {
        result.skipped.push({ date, label, reason: reasons.join("; ") });
        continue;
      }
      const [row] = await tx
        .insert(sessions)
        .values({
          classId: cls.id,
          startsAt,
          durationMin,
          capacity,
          roomId: input.roomId,
          primaryInstructorId: input.primaryInstructorId,
        })
        .returning({ id: sessions.id });
      result.created.push({ id: row.id, date, label });
    }
    return result;
  });
}

export async function listRooms(db: DbOrTx) {
  return db.select().from(rooms).orderBy(asc(rooms.name));
}

/** Instructors who can be given sessions; deactivated accounts are left out. */
export async function listInstructors(db: DbOrTx) {
  return db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.role, "instructor"), isNull(users.deactivatedAt)))
    .orderBy(asc(users.name));
}
