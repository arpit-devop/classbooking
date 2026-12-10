import { asc, count, eq, ilike, or, sql } from "drizzle-orm";
import { addDays, todayInStudio } from "@/lib/time";
import { assertStaff, type Actor } from "../actor";
import { clock } from "../clock";
import type { DbOrTx } from "../db";
import { members } from "../db/schema";
import { conflict, isUniqueViolation, notFound } from "../errors";

export type MemberInput = { name: string; email: string; membershipExpiresOn: string };

export const ALERT_WINDOW_DAYS = 7;

export type MembershipState = "active" | "expiring" | "expired";

export function membershipState(expiresOn: string, today = todayInStudio(clock.now())): MembershipState {
  if (expiresOn < today) return "expired";
  if (expiresOn <= addDays(today, ALERT_WINDOW_DAYS)) return "expiring";
  return "active";
}

/** Name or email contains the text. % and _ are escaped, so they match themselves. */
export function memberMatches(text: string | undefined) {
  const term = text?.trim();
  if (!term) return undefined;
  const like = `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  return or(ilike(members.name, like), ilike(members.email, like));
}

export async function listMembers(
  db: DbOrTx,
  actor: Actor,
  opts: { q?: string; page?: number; pageSize?: number } = {},
) {
  assertStaff(actor, "view members");
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
  const where = memberMatches(opts.q);

  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: members.id,
        name: members.name,
        email: members.email,
        membershipExpiresOn: members.membershipExpiresOn,
        activeBookings: sql<number>`(select count(*)::int from bookings b
          join sessions s on s.id = b.session_id
          where b.member_id = "members"."id" and b.status in ('booked', 'waitlisted') and s.starts_at > now())`,
      })
      .from(members)
      .where(where)
      .orderBy(asc(members.name), asc(members.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(members).where(where),
  ]);
  return {
    items: items.map((m) => ({ ...m, state: membershipState(m.membershipExpiresOn) })),
    total,
    page,
    pageSize,
  };
}

/** Small lookup for the "book a member" picker. */
export async function searchMembers(db: DbOrTx, actor: Actor, q: string) {
  assertStaff(actor, "search members");
  const rows = await db
    .select({ id: members.id, name: members.name, email: members.email, membershipExpiresOn: members.membershipExpiresOn })
    .from(members)
    .where(memberMatches(q))
    .orderBy(asc(members.name))
    .limit(10);
  return rows.map((m) => ({ ...m, state: membershipState(m.membershipExpiresOn) }));
}

export async function createMember(db: DbOrTx, actor: Actor, input: MemberInput) {
  assertStaff(actor, "add members");
  try {
    const [row] = await db
      .insert(members)
      .values({ ...input, email: input.email.trim().toLowerCase() })
      .returning();
    return row;
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict(`A member with the email ${input.email} already exists.`);
    throw e;
  }
}

export async function updateMember(db: DbOrTx, actor: Actor, id: number, input: Partial<MemberInput>) {
  assertStaff(actor, "edit members");
  try {
    const [row] = await db
      .update(members)
      .set({ ...input, ...(input.email ? { email: input.email.trim().toLowerCase() } : {}) })
      .where(eq(members.id, id))
      .returning();
    if (!row) throw notFound("Member not found.");
    return row;
  } catch (e) {
    if (isUniqueViolation(e)) throw conflict(`A member with the email ${input.email} already exists.`);
    throw e;
  }
}
