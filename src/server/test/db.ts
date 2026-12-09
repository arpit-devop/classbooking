/**
 * Test database helpers. Tests run against a real Postgres (the embedded one
 * from `npm run db:dev`) because the interesting behaviour - row locks,
 * triggers, partial unique indexes - only exists in a real database.
 */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb, type Db } from "../db";
import { classes, members, rooms, sessions, users } from "../db/schema";
import type { Actor } from "../actor";

export const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/classbooking_test";

export async function freshDb() {
  const { db, pool } = createDb(TEST_DB_URL, 10);
  await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
  await migrate(db, { migrationsFolder: "./drizzle" });
  return { db, close: () => pool.end() };
}

export async function fixtures(db: Db) {
  const [staffU, instU, inst2U] = await db
    .insert(users)
    .values([
      { email: "staff@t.dev", name: "Sam Staff", role: "staff", passwordHash: "x" },
      { email: "ivy@t.dev", name: "Ivy Instructor", role: "instructor", passwordHash: "x" },
      { email: "omar@t.dev", name: "Omar Instructor", role: "instructor", passwordHash: "x" },
    ])
    .returning();
  const [room] = await db.insert(rooms).values({ name: "Studio A" }).returning();
  const [cls] = await db
    .insert(classes)
    .values({ title: "Salsa", discipline: "Dance", defaultDurationMin: 60, defaultCapacity: 2 })
    .returning();
  const startsAt = new Date(Date.now() + 2 * 86_400_000);
  const [session] = await db
    .insert(sessions)
    .values({ classId: cls.id, startsAt, durationMin: 60, capacity: 2, roomId: room.id, primaryInstructorId: instU.id })
    .returning();
  const mk = (name: string, expires = "2099-01-01") => ({ name, email: `${name.toLowerCase()}@m.dev`, membershipExpiresOn: expires });
  const ms = await db
    .insert(members)
    .values([mk("Asha"), mk("Bilal"), mk("Chen"), mk("Dara"), mk("Eve", "2020-01-01")])
    .returning();
  const actor = (u: typeof staffU): Actor => ({ id: u.id, name: u.name, email: u.email, role: u.role });
  return { staff: actor(staffU), ivy: actor(instU), omar: actor(inst2U), room, cls, session, m: ms };
}
