import { and, count, eq, gt, lt } from "drizzle-orm";
import { createHash } from "node:crypto";
import { clock } from "./clock";
import type { Db } from "./db";
import { loginAttempts } from "./db/schema";
import { AppError } from "./errors";

const WINDOW_MIN = 15;
/** Wrong passwords for one email from one address. */
export const MAX_PER_ACCOUNT = 8;
/** Wrong passwords from one address, over all emails. Higher, since a whole studio can share one. */
export const MAX_PER_ADDRESS = 40;

// Hashed, so the table never lists who tried to sign in from where.
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Count a sign-in attempt, or refuse it with a 429. Kept in the database since
 * serverless instances share no memory. The attempt is written before it is
 * counted, so a burst of parallel guesses can't all slip in under the limit.
 * Limits are per address: a stranger can't lock someone else out of their account.
 *
 * Returns a function to call once the password turns out right, which forgets
 * this account's earlier failures.
 */
export async function countLoginAttempt(db: Db, email: string, ip: string) {
  const now = clock.now();
  const since = new Date(now.getTime() - WINDOW_MIN * 60_000);
  const addressKey = hash(ip);
  const accountKey = hash(`${ip}|${email}`);
  const ofAccount = eq(loginAttempts.accountKey, accountKey);

  await db.delete(loginAttempts).where(lt(loginAttempts.at, since));
  const [mine] = await db
    .insert(loginAttempts)
    .values({ accountKey, addressKey, at: now })
    .returning({ id: loginAttempts.id });

  const recent = async (which: typeof ofAccount) => {
    const [{ n }] = await db.select({ n: count() }).from(loginAttempts).where(and(which, gt(loginAttempts.at, since)));
    return n;
  };
  if ((await recent(ofAccount)) > MAX_PER_ACCOUNT || (await recent(eq(loginAttempts.addressKey, addressKey))) > MAX_PER_ADDRESS) {
    // A refused attempt doesn't count, so retrying doesn't make the wait longer.
    await db.delete(loginAttempts).where(eq(loginAttempts.id, mine.id));
    throw new AppError(429, `Too many wrong passwords. Wait ${WINDOW_MIN} minutes and try again.`);
  }
  return async () => {
    await db.delete(loginAttempts).where(ofAccount);
  };
}
