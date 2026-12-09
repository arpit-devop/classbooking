import { apiRoute, parseId } from "@/server/http";
import { removeCoInstructor } from "@/server/services/sessions";

export const DELETE = apiRoute<{ id: string; userId: string }>(async ({ params, db, actor }) =>
  removeCoInstructor(db, actor, parseId(params.id), parseId(params.userId, "instructor")),
);
