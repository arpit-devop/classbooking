import "server-only";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { getDb, type Db } from "./db";
import { authSessions, users } from "./db/schema";
import type { Actor } from "./actor";
import { forbidden, unauthorized } from "./errors";
import { countLoginAttempt } from "./login-throttle";

export const SESSION_COOKIE = "sb_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let dummyHash: string | undefined;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Returns the new session token, or null when the credentials don't match.
 * Throws a 429 after too many wrong passwords from the same address.
 */
export async function login(db: Db, emailInput: string, password: string, ip = "unknown") {
  const email = emailInput.trim().toLowerCase();
  const forgetFailures = await countLoginAttempt(db, email, ip);
  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Compare against a dummy hash when the user doesn't exist so timing doesn't reveal it.
  dummyHash ??= await bcrypt.hash("not-a-real-password", 10);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) return null;
  await forgetFailures();
  // Only said after the right password, so it doesn't reveal which emails have accounts.
  if (user.deactivatedAt) throw forbidden("This account is deactivated. Ask the studio admin to turn it back on.");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(authSessions).values({ tokenHash: sha256(token), userId: user.id, expiresAt });
  // Opportunistic cleanup of this user's expired sessions.
  await db
    .delete(authSessions)
    .where(and(eq(authSessions.userId, user.id), lt(authSessions.expiresAt, new Date())));
  return { token, expiresAt };
}

export async function logout(db: Db, token: string) {
  await db.delete(authSessions).where(eq(authSessions.tokenHash, sha256(token)));
}

export async function actorFromToken(db: Db, token: string): Promise<Actor | null> {
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(authSessions)
    .innerJoin(users, eq(users.id, authSessions.userId))
    .where(and(eq(authSessions.tokenHash, sha256(token)), gt(authSessions.expiresAt, new Date()), isNull(users.deactivatedAt)));
  return row ?? null;
}

/** The signed-in user for this request, or null. Memoised per request. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return actorFromToken(getDb(), token);
});

export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw unauthorized();
  return actor;
}
