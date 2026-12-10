import { asc, eq, inArray, sql } from "drizzle-orm";
import { assertAdmin, type Actor } from "../actor";
import type { DbOrTx, Tx } from "../db";
import { authSessions, users } from "../db/schema";
import { conflict, forbidden, isUniqueViolation, notFound } from "../errors";
import { hashPassword } from "../password";

/** Roles an admin manages. Admin accounts themselves are made with `npm run admin:create`. */
export const MANAGED_ROLES = ["staff", "instructor"] as const;
export type ManagedRole = (typeof MANAGED_ROLES)[number];

// Named one by one so the password hash can never end up in a response.
const accountColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  deactivatedAt: users.deactivatedAt,
};

const normalise = (email: string) => email.trim().toLowerCase();

async function friendlyDuplicate<T>(email: string | undefined, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict(`An account with the email ${email} already exists.`);
    throw e;
  }
}

export async function listAccounts(db: DbOrTx, actor: Actor) {
  assertAdmin(actor, "view accounts");
  return db
    .select({
      ...accountColumns,
      upcomingSessions: sql<number>`(select count(*)::int from sessions s
        where s.starts_at > now() and (s.primary_instructor_id = "users"."id" or exists (
          select 1 from session_co_instructors ci where ci.session_id = s.id and ci.instructor_id = "users"."id")))`,
    })
    .from(users)
    .where(inArray(users.role, [...MANAGED_ROLES]))
    .orderBy(asc(users.name), asc(users.id));
}

export type AccountRow = Awaited<ReturnType<typeof listAccounts>>[number];

export async function createAccount(
  db: DbOrTx,
  actor: Actor,
  input: { name: string; email: string; role: ManagedRole; password: string },
) {
  assertAdmin(actor, "add accounts");
  const passwordHash = await hashPassword(input.password);
  return friendlyDuplicate(input.email, async () => {
    const [row] = await db
      .insert(users)
      .values({ name: input.name.trim(), email: normalise(input.email), role: input.role, passwordHash })
      .returning(accountColumns);
    return row;
  });
}

/** Lock an account this admin may change. Admin accounts are off limits, including their own. */
async function loadManaged(tx: Tx, id: number) {
  const [row] = await tx.select(accountColumns).from(users).where(eq(users.id, id)).for("update");
  if (!row) throw notFound("Account not found.");
  if (row.role === "admin") throw forbidden("Admin accounts can't be changed here.");
  return row;
}

/**
 * Change a name or email. The role is fixed: sessions point at instructors and
 * history at whoever acted, so a person who changes jobs gets a new account.
 */
export async function updateAccount(
  db: DbOrTx,
  actor: Actor,
  id: number,
  input: { name?: string; email?: string },
) {
  assertAdmin(actor, "edit accounts");
  return friendlyDuplicate(input.email, () =>
    db.transaction(async (tx) => {
      const current = await loadManaged(tx, id);
      const [row] = await tx
        .update(users)
        .set({
          name: input.name?.trim() ?? current.name,
          email: input.email ? normalise(input.email) : current.email,
        })
        .where(eq(users.id, id))
        .returning(accountColumns);
      return row;
    }),
  );
}

/** Set a new password and sign the person out everywhere. */
export async function resetPassword(db: DbOrTx, actor: Actor, id: number, password: string) {
  assertAdmin(actor, "reset passwords");
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await loadManaged(tx, id);
    await tx.update(users).set({ passwordHash }).where(eq(users.id, id));
    await tx.delete(authSessions).where(eq(authSessions.userId, id));
  });
}

/**
 * Accounts are deactivated, never deleted, because booking history names them.
 * Deactivating signs the person out at once. Their sessions are left alone so
 * nothing disappears from the schedule; staff reassign those.
 */
export async function setAccountActive(db: DbOrTx, actor: Actor, id: number, active: boolean) {
  assertAdmin(actor, active ? "reactivate accounts" : "deactivate accounts");
  return db.transaction(async (tx) => {
    const current = await loadManaged(tx, id);
    const [row] = await tx
      .update(users)
      .set({ deactivatedAt: active ? null : (current.deactivatedAt ?? new Date()) })
      .where(eq(users.id, id))
      .returning(accountColumns);
    if (!active) await tx.delete(authSessions).where(eq(authSessions.userId, id));
    return row;
  });
}
