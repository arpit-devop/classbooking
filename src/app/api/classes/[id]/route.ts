import { apiRoute, parseBody, parseId } from "@/server/http";
import { getClass, updateClass } from "@/server/services/classes";
import { classInput } from "@/server/validation";

export const GET = apiRoute<{ id: string }>(async ({ params, db }) => getClass(db, parseId(params.id)));

export const PATCH = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  updateClass(db, actor, parseId(params.id), await parseBody(req, classInput.partial())),
);
