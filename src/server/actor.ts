import type { Role } from "./db/schema";
import { forbidden } from "./errors";

/** The signed-in user a service call is made on behalf of. */
export type Actor = { id: number; name: string; email: string; role: Role };

export function assertStaff(actor: Actor, action = "do that") {
  if (actor.role !== "staff") throw forbidden(`Only studio staff can ${action}.`);
}

export const isStaff = (actor: Actor) => actor.role === "staff";
