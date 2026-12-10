import { sql } from "drizzle-orm";
import { STUDIO_TZ } from "@/lib/time";
import { isStaff, type Actor } from "../actor";
import type { DbOrTx } from "../db";

/**
 * Headline numbers, breakdowns and the 8-week attendance series. "Today" and
 * "this week" (Monday start) are computed in the studio timezone inside SQL so
 * the database and the UI agree regardless of where the server runs.
 * Instructors get the same view scoped to their own sessions.
 */
export async function getDashboard(db: DbOrTx, actor: Actor) {
  const tz = STUDIO_TZ;
  const scope =
    isStaff(actor)
      ? sql`true`
      : sql`(s.primary_instructor_id = ${actor.id} or exists (
          select 1 from session_co_instructors ci where ci.session_id = s.id and ci.instructor_id = ${actor.id}))`;
  const localDate = (col: ReturnType<typeof sql>) => sql`(${col} at time zone ${tz})::date`;
  const today = sql`(now() at time zone ${tz})::date`;
  const weekStart = sql`date_trunc('week', now() at time zone ${tz})::date`;

  const [headline] = (
    await db.execute<{
      sessions_today: number;
      bookings_today: number;
      no_shows_week: number;
      waitlisted_members: number;
    }>(sql`
      select
        (select count(*)::int from sessions s where ${scope} and ${localDate(sql`s.starts_at`)} = ${today}) as sessions_today,
        (select count(*)::int from bookings b join sessions s on s.id = b.session_id
          where ${scope} and ${localDate(sql`b.created_at`)} = ${today}) as bookings_today,
        (select count(*)::int from bookings b join sessions s on s.id = b.session_id
          where ${scope} and b.status = 'no_show'
            and ${localDate(sql`s.starts_at`)} >= ${weekStart}
            and ${localDate(sql`s.starts_at`)} < ${weekStart} + 7) as no_shows_week,
        (select count(distinct b.member_id)::int from bookings b join sessions s on s.id = b.session_id
          where ${scope} and b.status = 'waitlisted' and s.starts_at > now()) as waitlisted_members
    `)
  ).rows;

  const byStatus = (
    await db.execute<{ status: string; n: number }>(sql`
      select b.status, count(*)::int as n
      from bookings b join sessions s on s.id = b.session_id
      where ${scope}
      group by b.status`)
  ).rows;

  const byClass = (
    await db.execute<{ class_id: number; title: string; color_key: string; n: number }>(sql`
      select c.id as class_id, c.title, c.color_key, count(b.id)::int as n
      from bookings b
      join sessions s on s.id = b.session_id
      join classes c on c.id = s.class_id
      where ${scope} and b.status <> 'cancelled'
      group by c.id, c.title, c.color_key
      order by n desc, c.title`)
  ).rows;

  // Zero-filled: generate_series gives every week even if nothing was attended.
  const weekly = (
    await db.execute<{ week: string; attended: number }>(sql`
      with weeks as (
        select generate_series(${weekStart} - 49, ${weekStart}, interval '7 days')::date as week
      )
      select to_char(w.week, 'YYYY-MM-DD') as week, count(b.id)::int as attended
      from weeks w
      left join sessions s
        on date_trunc('week', s.starts_at at time zone ${tz})::date = w.week and ${scope}
      left join bookings b on b.session_id = s.id and b.status = 'attended'
      group by w.week
      order by w.week`)
  ).rows;

  return {
    sessionsToday: headline.sessions_today,
    bookingsToday: headline.bookings_today,
    noShowsThisWeek: headline.no_shows_week,
    waitlistedMembers: headline.waitlisted_members,
    byStatus,
    byClass,
    weekly,
  };
}
