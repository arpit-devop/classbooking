import { and, asc, eq, sql } from "drizzle-orm";
import { addMonths, isPlainMonth, STUDIO_TZ, studioInstant, todayInStudio } from "@/lib/time";
import { assertAdmin, isAdmin, type Actor } from "../actor";
import { clock } from "../clock";
import type { DbOrTx } from "../db";
import { instructorPayRates, users } from "../db/schema";
import { badRequest, forbidden, notFound, unprocessable } from "../errors";

export type PayLine = {
  sessionId: number;
  startsAt: Date;
  durationMin: number;
  classTitle: string;
  instructorId: number;
  instructorName: string;
  role: "lead" | "co";
  /** null when no rate covers that date. Such a session is flagged, never counted as free. */
  ratePaise: number | null;
};

/**
 * Pay for one studio-local month. Every session that has finished pays its
 * primary instructor and each co-instructor their own rate, as it stood on the
 * day of the session. Sessions of archived classes count: they were taught.
 * Admins see everyone (or one instructor); instructors only ever see themselves.
 */
export async function getPayroll(db: DbOrTx, actor: Actor, input: { month: string; instructorId?: number }) {
  if (!isAdmin(actor) && actor.role !== "instructor") throw forbidden("Only the admin can view instructor pay.");
  if (!isPlainMonth(input.month)) throw badRequest("Use a YYYY-MM month.");
  const only = isAdmin(actor) ? input.instructorId : actor.id;
  const from = studioInstant(`${input.month}-01`, "00:00");
  const to = studioInstant(`${addMonths(input.month, 1)}-01`, "00:00");

  const { rows } = await db.execute<{
    session_id: number;
    starts_at: string | Date;
    duration_min: number;
    title: string;
    instructor_id: number;
    name: string;
    role: "lead" | "co";
    rate: number | null;
  }>(sql`
    with done as (
      select s.id, s.class_id, s.starts_at, s.duration_min, s.primary_instructor_id,
        (s.starts_at at time zone ${STUDIO_TZ})::date as day
      from sessions s
      where s.starts_at >= ${from} and s.starts_at < ${to}
        and s.starts_at + make_interval(mins => s.duration_min) <= ${clock.now()}
    ), taught as (
      select done.*, primary_instructor_id as instructor_id, 'lead' as role from done
      union all
      select done.*, ci.instructor_id, 'co' as role
      from done join session_co_instructors ci on ci.session_id = done.id
      where ci.instructor_id <> done.primary_instructor_id
    )
    select t.id as session_id, t.starts_at, t.duration_min, c.title, t.instructor_id, u.name, t.role,
      (select r.amount_paise from instructor_pay_rates r
        where r.instructor_id = t.instructor_id and r.effective_from <= t.day
        order by r.effective_from desc limit 1) as rate
    from taught t
    join classes c on c.id = t.class_id
    join users u on u.id = t.instructor_id
    ${only ? sql`where t.instructor_id = ${only}` : sql``}
    order by t.starts_at, t.id, t.role desc, u.name`);

  const lines: PayLine[] = rows.map((r) => ({
    sessionId: r.session_id,
    startsAt: new Date(r.starts_at),
    durationMin: r.duration_min,
    classTitle: r.title,
    instructorId: r.instructor_id,
    instructorName: r.name,
    role: r.role,
    ratePaise: r.rate,
  }));

  const people = await db
    .select({ id: users.id, name: users.name, deactivatedAt: users.deactivatedAt })
    .from(users)
    .where(and(eq(users.role, "instructor"), only ? eq(users.id, only) : undefined))
    .orderBy(asc(users.name));
  if (only && !people.length) throw notFound("Instructor not found.");
  const rates = await db
    .select({
      instructorId: instructorPayRates.instructorId,
      from: instructorPayRates.effectiveFrom,
      amountPaise: instructorPayRates.amountPaise,
    })
    .from(instructorPayRates)
    .where(only ? eq(instructorPayRates.instructorId, only) : undefined)
    .orderBy(asc(instructorPayRates.effectiveFrom));

  const today = todayInStudio(clock.now());
  const instructors = people
    .map((p) => {
      const mine = lines.filter((l) => l.instructorId === p.id);
      const history = rates.filter((r) => r.instructorId === p.id).map(({ from, amountPaise }) => ({ from, amountPaise }));
      return {
        id: p.id,
        name: p.name,
        active: !p.deactivatedAt,
        ...summarise(mine),
        rates: history,
        currentRatePaise: history.filter((r) => r.from <= today).at(-1)?.amountPaise ?? null,
      };
    })
    // Someone who has left still shows up in the months they taught.
    .filter((p) => p.active || p.sessions || only);

  return { month: input.month, instructors, lines, totals: summarise(lines) };
}

function summarise(lines: PayLine[]) {
  return {
    sessions: lines.length,
    led: lines.filter((l) => l.role === "lead").length,
    coTaught: lines.filter((l) => l.role === "co").length,
    minutes: lines.reduce((n, l) => n + l.durationMin, 0),
    payPaise: lines.reduce((n, l) => n + (l.ratePaise ?? 0), 0),
    missingRate: lines.filter((l) => l.ratePaise === null).length,
  };
}

/** Set the rate from a date on. Setting the same date again corrects it. */
export async function setPayRate(
  db: DbOrTx,
  actor: Actor,
  instructorId: number,
  input: { amount: number; from: string },
) {
  assertAdmin(actor, "set pay rates");
  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, instructorId));
  if (!u) throw notFound("Instructor not found.");
  if (u.role !== "instructor") throw unprocessable("Only instructors are paid per session.");
  const set = { amountPaise: Math.round(input.amount * 100), setById: actor.id };
  await db
    .insert(instructorPayRates)
    .values({ instructorId, effectiveFrom: input.from, ...set })
    .onConflictDoUpdate({ target: [instructorPayRates.instructorId, instructorPayRates.effectiveFrom], set });
}

/** Take back a rate entered by mistake. The rate before it applies again. */
export async function removePayRate(db: DbOrTx, actor: Actor, instructorId: number, from: string) {
  assertAdmin(actor, "remove pay rates");
  const gone = await db
    .delete(instructorPayRates)
    .where(and(eq(instructorPayRates.instructorId, instructorId), eq(instructorPayRates.effectiveFrom, from)))
    .returning({ from: instructorPayRates.effectiveFrom });
  if (!gone.length) throw notFound("That rate no longer exists.");
}

export type Payroll = Awaited<ReturnType<typeof getPayroll>>;
