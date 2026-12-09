/**
 * Wipe the database named by DATABASE_URL, re-run migrations and seed demo
 * data. Dropping the schema doesn't fire row triggers, which is the only way
 * booking history ever disappears - and only for a full demo reset.
 */
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { createDb } from "../src/server/db";
import { runMigrations } from "./migrate";
import { seed } from "./seed";

config({ path: ".env.local" });

async function main() {
  const url = process.env.DATABASE_URL!;
  const { db, pool } = createDb(url, 1);
  await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
  await pool.end();
  await runMigrations(url);
  console.log("Seeded", await seed(url));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
