import type { Role } from "./db/schema";
import { forbidden } from "./errors";

/** The signed-in user a service call is made on behalf of. */
export type Actor = { id: number; name: string; email: string; role: Role };

/** Admins can do everything studio staff can, so every staff check goes through here. */
export const isStaff = (actor: { role: Role }) => actor.role === "staff" || actor.role === "admin";
export const isAdmin = (actor: { role: Role }) => actor.role === "admin";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  staff: "Studio staff",
  instructor: "Instructor",
};

export function assertStaff(actor: Actor, action = "do that") {
  if (!isStaff(actor)) throw forbidden(`Only studio staff can ${action}.`);
}

export function assertAdmin(actor: Actor, action = "do that") {
  if (!isAdmin(actor)) throw forbidden(`Only the admin can ${action}.`);
}
