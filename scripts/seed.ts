/**
 * Demo data: 2 staff, 4 instructors, 4 rooms, 7 classes (one archived),
 * ~10 weeks of sessions (8 past, 2 upcoming), 40 members (some expired or
 * expiring) and bookings in every status with matching history.
 *
 * Rows are inserted directly rather than through the services so history can
 * be back-dated, but the data follows the same rules: never over capacity,
 * waitlists only on full sessions, settled only after the session started.
 * Deterministic (seeded PRNG), so every reset gives the same studio.
 */
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { createDb } from "../src/server/db";
import {
  bookingEvents,
  bookings,
  classes,
  instructorPayRates,
  members,
  rooms,
  sessionCoInstructors,
  sessions,
  users,
  type BookingStatus,
  type ColorKey,
} from "../src/server/db/schema";
import bcrypt from "bcryptjs";
import { addDays, isoWeekday, studioDate, studioInstant, todayInStudio } from "../src/lib/time";

config({ path: ".env.local" });

export const DEMO_PASSWORD = "studio123";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261209);
const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const shuffle = <T>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const MEMBER_NAMES = [
  "Aarav Shah", "Priya Nair", "Zoe Fernandes", "Ishaan Gupta", "Meera Iyer", "Rahul Verma",
  "Sara Thomas", "Vikram Joshi", "Nisha Reddy", "Arjun Pillai", "Tara Menon", "Kunal Bose",
  "Aditi Kulkarni", "Neil D'Souza", "Riya Chatterjee", "Omar Qureshi", "Lina Patel", "Yash Agarwal",
  "Kavya Rao", "Dhruv Sinha", "Ananya Das", "Farhan Ali", "Ira Banerjee", "Sameer Khan",
  "Pooja Hegde", "Nikhil Jain", "Simran Kaur", "Aditya Bhat", "Esha Malik", "Rohan Pinto",
  "Maya Srinivasan", "Zara Hussain", "Varun Saxena", "Diya Mukherjee", "Kabir Arora",
  "Leela Krishnan", "Jai Chopra", "Naina Kapoor", "Reyansh Desai", "Tanvi Shetty",
];

const NOTES = [
  "Asked to be told if a spot opens on Thursday too.",
  "First class — gave a quick studio tour.",
  "Recovering from a knee injury; instructor informed.",
  "Paid for a drop-in guest pass at the desk.",
  "Called to confirm they're running late.",
];

export async function seed(url: string) {
  const { db, pool } = createDb(url, 2);
  const today = todayInStudio();
  const now = new Date();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await db.execute(sql`select 1`); // fail fast if the database is unreachable

  const staffAndInstructors = await db
    .insert(users)
    .values([
      { email: "maya@studio.test", name: "Maya Kapoor", role: "staff" as const, passwordHash },
      { email: "rohan@studio.test", name: "Rohan Mehta", role: "staff" as const, passwordHash },
      { email: "ananya@studio.test", name: "Ananya Rao", role: "instructor" as const, passwordHash },
      { email: "kabir@studio.test", name: "Kabir Singh", role: "instructor" as const, passwordHash },
      { email: "leah@studio.test", name: "Leah Fernandes", role: "instructor" as const, passwordHash },
      { email: "dev@studio.test", name: "Dev Malhotra", role: "instructor" as const, passwordHash },
      { email: "admin@studio.test", name: "Nisha Verma", role: "admin" as const, passwordHash },
    ])
    .returning();
  const [maya, rohan, ananya, kabir, leah, dev] = staffAndInstructors;
  const staffIds = [maya.id, rohan.id];

  const [studioA, studioB, studioC, matRoom] = await db
    .insert(rooms)
    .values([{ name: "Studio A" }, { name: "Studio B" }, { name: "Studio C" }, { name: "Mat Room" }])
    .returning();

  type ClassSeed = {
    title: string; discipline: string; colorKey: ColorKey; dur: number; cap: number; desc: string;
    archived?: boolean; popularity: number;
    slots: { days: number[]; time: string; room: number; instructor: number; co?: number }[];
  };
  const classSeeds: ClassSeed[] = [
    { title: "Vinyasa Flow", discipline: "Yoga", colorKey: "mint", dur: 60, cap: 14, popularity: 0.85,
      desc: "Breath-led flowing sequences for all levels.",
      slots: [{ days: [1, 3, 5], time: "07:00", room: studioA.id, instructor: ananya.id },
              { days: [2, 4, 6], time: "07:30", room: matRoom.id, instructor: ananya.id }] },
    { title: "Salsa Basics", discipline: "Dance", colorKey: "peach", dur: 60, cap: 16, popularity: 1.05,
      desc: "Footwork, timing and partner basics. No partner needed.",
      slots: [{ days: [2, 4], time: "19:00", room: studioB.id, instructor: kabir.id }] },
    { title: "HIIT Blast", discipline: "HIIT", colorKey: "rose", dur: 45, cap: 12, popularity: 1.15,
      desc: "Short, hard intervals. Bring water.",
      slots: [{ days: [1, 3], time: "18:00", room: studioC.id, instructor: dev.id },
              { days: [6], time: "09:00", room: studioC.id, instructor: dev.id, co: kabir.id }] },
    { title: "Reformer Pilates", discipline: "Pilates", colorKey: "lilac", dur: 50, cap: 8, popularity: 1.2,
      desc: "Machine-based Pilates in a small group.",
      slots: [{ days: [2, 4], time: "08:30", room: studioA.id, instructor: leah.id },
              { days: [3], time: "12:30", room: studioA.id, instructor: leah.id }] },
    { title: "Strength Lab", discipline: "Strength", colorKey: "lime", dur: 60, cap: 10, popularity: 0.8,
      desc: "Barbell and kettlebell fundamentals.",
      slots: [{ days: [1, 5], time: "19:30", room: studioC.id, instructor: dev.id },
              { days: [3], time: "10:00", room: studioC.id, instructor: dev.id }] },
    { title: "Contemporary Dance", discipline: "Dance", colorKey: "peach", dur: 75, cap: 14, popularity: 0.9,
      desc: "Floor work, improvisation and short choreography.",
      slots: [{ days: [5], time: "18:00", room: studioB.id, instructor: leah.id, co: kabir.id },
              { days: [3], time: "17:00", room: studioB.id, instructor: kabir.id }] },
    { title: "Zumba Gold", discipline: "Dance", colorKey: "rose", dur: 45, cap: 20, popularity: 0.6, archived: true,
      desc: "Gentle, low-impact Zumba. Paused for the winter term.",
      slots: [{ days: [2], time: "11:00", room: studioB.id, instructor: kabir.id }] },
  ];

  const classRows = await db
    .insert(classes)
    .values(
      classSeeds.map((c) => ({
        title: c.title, description: c.desc, discipline: c.discipline, colorKey: c.colorKey,
        defaultDurationMin: c.dur, defaultCapacity: c.cap,
        archivedAt: c.archived ? addDaysToDate(now, -20) : null,
      })),
    )
    .returning();

  // Members: most active, 4 expired, 5 expiring within the week, 1 expiring today.
  const memberRows = await db
    .insert(members)
    .values(
      MEMBER_NAMES.map((name, i) => {
        let offset: number;
        if (i < 4) offset = -between(3, 40);
        else if (i < 9) offset = between(1, 6);
        else if (i === 9) offset = 0;
        else offset = between(20, 320);
        const email = name.toLowerCase().replace(/[^a-z ]/g, "").replace(" ", ".") + "@mail.test";
        return { name, email, membershipExpiresOn: addDays(today, offset) };
      }),
    )
    .returning();

  // Sessions from the Monday 8 weeks ago through 2 weeks ahead.
  const thisMonday = addDays(today, 1 - isoWeekday(today));
  const firstDay = addDays(thisMonday, -56);
  const lastDay = addDays(thisMonday, 20);

  type SessionPlan = typeof sessions.$inferInsert & { popularity: number; archived: boolean; co?: number };
  const plans: SessionPlan[] = [];
  classSeeds.forEach((c, idx) => {
    const cls = classRows[idx];
    for (let d = firstDay; d <= lastDay; d = addDays(d, 1)) {
      if (c.archived && d > addDays(today, -20)) continue; // archived: only history
      for (const slot of c.slots) {
        if (!slot.days.includes(isoWeekday(d))) continue;
        plans.push({
          classId: cls.id, startsAt: studioInstant(d, slot.time), durationMin: c.dur, capacity: c.cap,
          roomId: slot.room, primaryInstructorId: slot.instructor,
          popularity: c.popularity, archived: !!c.archived, co: slot.co,
        });
      }
    }
  });

  const sessionRows = await db
    .insert(sessions)
    .values(plans.map((p) => ({ classId: p.classId, startsAt: p.startsAt, durationMin: p.durationMin, capacity: p.capacity, roomId: p.roomId, primaryInstructorId: p.primaryInstructorId })))
    .returning();
  const coRows = sessionRows
    .map((s, i) => ({ sessionId: s.id, instructorId: plans[i].co }))
    .filter((r): r is { sessionId: number; instructorId: number } => !!r.instructorId);
  if (coRows.length) await db.insert(sessionCoInstructors).values(coRows);

  // Pay per session. Kabir had a raise this month, so last month shows the old rate.
  const rates: [number, string, number][] = [
    [ananya.id, addDays(firstDay, -30), 800],
    [kabir.id, addDays(firstDay, -30), 700],
    [kabir.id, today.slice(0, 7) + "-01", 750],
    [leah.id, addDays(firstDay, -30), 900],
    [dev.id, addDays(firstDay, -30), 850],
  ];
  await db.insert(instructorPayRates).values(
    rates.map(([instructorId, effectiveFrom, rupees]) => ({
      instructorId, effectiveFrom, amountPaise: rupees * 100, setById: staffAndInstructors[6].id,
    })),
  );

  // Bookings and their history.
  type EventSeed = typeof bookingEvents.$inferInsert;
  let bookingCount = 0;
  for (let i = 0; i < sessionRows.length; i++) {
    const s = sessionRows[i];
    const plan = plans[i];
    const started = s.startsAt <= now;
    const sessionDay = studioDate(s.startsAt);
    const eligible = memberRows.filter((m) => m.membershipExpiresOn >= (started ? sessionDay : today));
    const demand = Math.round(s.capacity * plan.popularity * (0.65 + rand() * 0.45));
    const chosen = shuffle(eligible).slice(0, Math.min(demand, eligible.length));
    if (!chosen.length) continue;

    // Bookings were made 1-12 days before the session, never in the future.
    const latest = Math.min(s.startsAt.getTime() - 3_600_000, now.getTime() - 60_000);
    const times = chosen
      .map(() => new Date(latest - between(0, 12 * 24) * 3_600_000 - between(0, 59) * 60_000))
      .sort((a, b) => a.getTime() - b.getTime());
    // A few upcoming bookings were made today so "bookings today" isn't empty.
    if (!started && rand() < 0.35) times[times.length - 1] = new Date(now.getTime() - between(5, 300) * 60_000);
    times.sort((a, b) => a.getTime() - b.getTime());

    const instructor = plan.primaryInstructorId;
    let bookedSoFar = 0;
    const rows: { memberId: number; status: BookingStatus; createdAt: Date; createdById: number; events: Omit<EventSeed, "bookingId">[] }[] = [];

    chosen.forEach((m, k) => {
      const createdAt = times[k];
      const by = pick(staffIds);
      const initial: BookingStatus = bookedSoFar < s.capacity ? "booked" : "waitlisted";
      if (initial === "booked") bookedSoFar++;
      const events: Omit<EventSeed, "bookingId">[] = [
        { type: "created", newStatus: initial, actorUserId: by, createdAt },
      ];
      let status: BookingStatus = initial;
      const roll = rand();

      if (roll < 0.06 && status === "booked") {
        // Cancelled ahead of time; the spot went to the waitlist (handled below).
        const at = new Date(createdAt.getTime() + between(1, 48) * 3_600_000);
        if (at < s.startsAt && at < now) {
          events.push({ type: "status_change", oldStatus: "booked", newStatus: "cancelled", actorUserId: by, createdAt: at,
            note: rand() < 0.5 ? "Member called to cancel." : undefined });
          status = "cancelled";
          bookedSoFar--;
        }
      }
      if (rand() < 0.07) {
        events.push({ type: "note", note: pick(NOTES), actorUserId: by,
          createdAt: new Date(createdAt.getTime() + between(1, 30) * 60_000) });
      }
      rows.push({ memberId: m.id, status, createdAt, createdById: by, events });
    });

    // Promote waitlisted members into spots freed by cancellations, earliest first.
    for (const r of rows) {
      if (bookedSoFar >= s.capacity) break;
      if (r.status !== "waitlisted") continue;
      const cancelAt = rows
        .flatMap((x) => x.events)
        .filter((e) => e.newStatus === "cancelled")
        .map((e) => e.createdAt as Date)
        .sort((a, b) => a.getTime() - b.getTime())[0];
      const at = cancelAt && cancelAt > r.createdAt ? cancelAt : new Date(r.createdAt.getTime() + 60_000);
      r.events.push({ type: "status_change", oldStatus: "waitlisted", newStatus: "booked", actorUserId: r.createdById,
        createdAt: at, note: "Promoted from waitlist: a booked member cancelled." });
      r.status = "booked";
      bookedSoFar++;
    }

    // Settle past sessions: most attended, some no-shows.
    if (started) {
      const settleAt = new Date(s.startsAt.getTime() + (s.durationMin + between(5, 90)) * 60_000);
      if (settleAt < now) {
        for (const r of rows) {
          if (r.status !== "booked") continue;
          const outcome: BookingStatus = rand() < 0.86 ? "attended" : "no_show";
          r.events.push({ type: "status_change", oldStatus: "booked", newStatus: outcome, actorUserId: instructor, createdAt: settleAt });
          r.status = outcome;
        }
      }
    }

    const inserted = await db
      .insert(bookings)
      .values(rows.map((r) => ({
        sessionId: s.id, memberId: r.memberId, status: r.status, createdAt: r.createdAt,
        updatedAt: (r.events.at(-1)?.createdAt as Date) ?? r.createdAt, createdById: r.createdById,
      })))
      .returning({ id: bookings.id });
    const events = rows.flatMap((r, k) => r.events.map((e) => ({ ...e, bookingId: inserted[k].id })));
    if (events.length) await db.insert(bookingEvents).values(events);
    bookingCount += rows.length;
  }

  await pool.end();
  return { users: staffAndInstructors.length, sessions: sessionRows.length, members: memberRows.length, bookings: bookingCount };
}

function addDaysToDate(d: Date, days: number) {
  return new Date(d.getTime() + days * 86_400_000);
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed.ts")) {
  seed(process.env.DATABASE_URL!)
    .then((r) => console.log("Seeded", r))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
