import { sql } from "drizzle-orm";
import { addDays, daysBetween, isoWeekday, STUDIO_TZ, studioInstant } from "@/lib/time";
import { assertStaff, type Actor } from "../actor";
import type { DbOrTx } from "../db";
import { badRequest } from "../errors";

/**
 * The studio's opening hours, used as the "100%" for time in use. The app has
 * no opening-hours setting, so this is a stated assumption shown on the page.
 */
export const OPEN_HOUR = 6;
export const CLOSE_HOUR = 22;
const MAX_RANGE_DAYS = 366;

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * How much each room is used between two studio-local dates (inclusive), and
 * which hours of the week are busiest. Read-only. Sessions of archived classes
 * count, because they did take up the room. A session running past opening
 * hours counts in full towards hours booked, but only its part inside opening
 * hours counts towards the percentages, so those can't exceed 100%.
 */
export async function getRoomUtilization(db: DbOrTx, actor: Actor, range: { from: string; to: string }) {
  assertStaff(actor, "view room use");
  const { from, to } = range;
  if (to < from) throw badRequest("The end date is before the start date.");
  const days = daysBetween(from, to) + 1;
  if (days > MAX_RANGE_DAYS) throw badRequest("Choose a range of one year or less.");

  // Sessions in range as studio wall-clock times, plus that day's opening window.
  const inRange = sql`
    select s.id, s.room_id, s.capacity, s.duration_min,
      t.starts, t.starts + make_interval(mins => s.duration_min) as ends,
      date_trunc('day', t.starts) as day
    from sessions s
    cross join lateral (select s.starts_at at time zone ${STUDIO_TZ} as starts) t
    where s.starts_at >= ${studioInstant(from, "00:00")} and s.starts_at < ${studioInstant(addDays(to, 1), "00:00")}`;

  const rows = (
    await db.execute<{
      id: number;
      name: string;
      sessions: number;
      minutes: number;
      open_minutes: number;
      seats: number;
      taken: number;
    }>(sql`
      with s as (${inRange})
      select r.id, r.name, count(s.id)::int as sessions,
        coalesce(sum(s.duration_min), 0)::int as minutes,
        coalesce(sum(greatest(0, extract(epoch from
          least(s.ends, s.day + make_interval(hours => ${CLOSE_HOUR}::int))
          - greatest(s.starts, s.day + make_interval(hours => ${OPEN_HOUR}::int))) / 60)), 0)::int as open_minutes,
        coalesce(sum(s.capacity), 0)::int as seats,
        coalesce(sum(b.taken), 0)::int as taken
      from rooms r
      left join s on s.room_id = r.id
      left join lateral (
        select count(*) as taken from bookings b
        where b.session_id = s.id and b.status in ('booked', 'attended', 'no_show')
      ) b on true
      group by r.id, r.name
      order by open_minutes desc, r.name`)
  ).rows;

  const hourly = (
    await db.execute<{ weekday: number; hour: number; minutes: number }>(sql`
      with s as (${inRange})
      select extract(isodow from s.day)::int as weekday, h.hour,
        sum(extract(epoch from
          least(s.ends, s.day + make_interval(hours => h.hour + 1))
          - greatest(s.starts, s.day + make_interval(hours => h.hour))) / 60)::int as minutes
      from s
      join generate_series(${OPEN_HOUR}::int, ${CLOSE_HOUR - 1}::int) as h(hour)
        on s.starts < s.day + make_interval(hours => h.hour + 1)
        and s.ends > s.day + make_interval(hours => h.hour)
      group by 1, 2`)
  ).rows;

  const openMinutesPerRoom = days * (CLOSE_HOUR - OPEN_HOUR) * 60;
  const rooms = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sessions: r.sessions,
    hours: r.minutes / 60,
    inUsePct: pct(r.open_minutes, openMinutesPerRoom),
    seats: r.seats,
    taken: r.taken,
    /** null when the room had no sessions: there is nothing to be full of. */
    filledPct: r.seats ? pct(r.taken, r.seats) : null,
  }));

  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
  const totals = {
    sessions: sum((r) => r.sessions),
    hours: sum((r) => r.minutes) / 60,
    inUsePct: pct(sum((r) => r.open_minutes), openMinutesPerRoom * rows.length),
    filledPct: sum((r) => r.seats) ? pct(sum((r) => r.taken), sum((r) => r.seats)) : null,
  };

  // Each cell is a share of room time: minutes used / (rooms x that weekday's dates x 60).
  const dates = Array.from({ length: 8 }, () => 0);
  for (let i = 0; i < days; i++) dates[isoWeekday(addDays(from, i))]++;
  const used = new Map(hourly.map((h) => [`${h.weekday}-${h.hour}`, h.minutes]));
  const week = Array.from({ length: 7 }, (_, i) => ({
    weekday: i + 1,
    hours: Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, j) => ({
      hour: OPEN_HOUR + j,
      pct: pct(used.get(`${i + 1}-${OPEN_HOUR + j}`) ?? 0, rows.length * dates[i + 1] * 60),
    })),
  }));

  return { from, to, days, rooms, totals, week };
}

export type RoomUtilization = Awaited<ReturnType<typeof getRoomUtilization>>;
