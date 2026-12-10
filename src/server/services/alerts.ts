import { and, asc, eq, lte, sql } from "drizzle-orm";
import { addDays, todayInStudio } from "@/lib/time";
import { assertStaff, isStaff, type Actor } from "../actor";
import { clock } from "../clock";
import type { DbOrTx } from "../db";
import { memberAlertDismissals, members } from "../db/schema";
import { notFound, unprocessable } from "../errors";
import { ALERT_WINDOW_DAYS, membershipState } from "./members";

/**
 * A member is alerting when their expiry is within the next 7 days or already
 * past, AND no dismissal exists for their *current* expiry date. Dismissals
 * remember the date they were for, so renewing to a later date makes the old
 * dismissal irrelevant and the alert returns once the new date is close.
 */
function alertingWhere() {
  const cutoff = addDays(todayInStudio(clock.now()), ALERT_WINDOW_DAYS);
  return and(
    lte(members.membershipExpiresOn, cutoff),
    sql`not exists (select 1 from member_alert_dismissals d
      where d.member_id = "members"."id" and d.dismissed_for_expiry = "members"."membership_expires_on")`,
  );
}

export async function listAlerts(db: DbOrTx, actor: Actor) {
  assertStaff(actor, "view membership alerts");
  const rows = await db
    .select({
      id: members.id,
      name: members.name,
      email: members.email,
      membershipExpiresOn: members.membershipExpiresOn,
    })
    .from(members)
    .where(alertingWhere())
    .orderBy(asc(members.membershipExpiresOn), asc(members.name));
  return rows.map((r) => ({ ...r, state: membershipState(r.membershipExpiresOn) }));
}

/** Badge count for the nav. Instructors don't manage memberships, so theirs is 0. */
export async function alertCount(db: DbOrTx, actor: Actor) {
  if (!isStaff(actor)) return 0;
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(members)
    .where(alertingWhere());
  return n;
}

export async function dismissAlert(db: DbOrTx, actor: Actor, memberId: number) {
  assertStaff(actor, "dismiss alerts");
  const [m] = await db.select().from(members).where(eq(members.id, memberId));
  if (!m) throw notFound("Member not found.");
  if (membershipState(m.membershipExpiresOn) === "active") {
    throw unprocessable(`${m.name}'s membership isn't expiring soon, so there's no alert to dismiss.`);
  }
  await db
    .insert(memberAlertDismissals)
    .values({ memberId, dismissedForExpiry: m.membershipExpiresOn, dismissedById: actor.id })
    .onConflictDoNothing();
}
