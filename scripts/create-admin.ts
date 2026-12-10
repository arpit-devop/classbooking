/**
 * Create an admin account, or set a new password for an existing one:
 *
 *   ADMIN_PASSWORD=... npm run admin:create -- admin@example.com "Full Name"
 *
 * Admins are made here and not in the app, so nobody signed in to the app can
 * create or lock out an admin. The password comes from the environment to keep
 * it out of the process list.
 */
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { createDb } from "../src/server/db";
import { authSessions, users } from "../src/server/db/schema";
import { hashPassword } from "../src/server/password";
import { password as passwordSchema } from "../src/server/validation";

config({ path: ".env.local" });

async function main() {
  const [emailArg, name] = process.argv.slice(2);
  if (!emailArg || !name) throw new Error('Usage: npm run admin:create -- <email> "<name>" (with ADMIN_PASSWORD set)');
  const email = emailArg.trim().toLowerCase();
  const passwordHash = await hashPassword(passwordSchema.parse(process.env.ADMIN_PASSWORD));

  const { db, pool } = createDb(process.env.DATABASE_URL!, 1);
  try {
    const [existing] = await db.select().from(users).where(eq(users.email, email));
    if (existing && existing.role !== "admin") throw new Error(`${email} already has a ${existing.role} account.`);
    if (existing) {
      await db.update(users).set({ passwordHash, name }).where(eq(users.id, existing.id));
      await db.delete(authSessions).where(eq(authSessions.userId, existing.id));
    } else {
      await db.insert(users).values({ email, name, role: "admin", passwordHash });
    }
    console.log(`${existing ? "Updated" : "Created"} admin ${email}`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
