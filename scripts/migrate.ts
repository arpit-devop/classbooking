import { config } from "dotenv";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "../src/server/db";

config({ path: ".env.local" });

export async function runMigrations(url: string) {
  const { db, pool } = createDb(url, 1);
  await migrate(db, { migrationsFolder: "./drizzle" });
  await pool.end();
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  runMigrations(process.env.DATABASE_URL!)
    .then(() => console.log("Migrations applied"))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
