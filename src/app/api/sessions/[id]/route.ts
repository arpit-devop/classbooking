import { apiRoute, parseBody, parseId } from "@/server/http";
import { deleteSession, getSession, updateSession } from "@/server/services/sessions";
import { sessionUpdate } from "@/server/validation";

export const GET = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  getSession(db, actor, parseId(params.id)),
);

export const PATCH = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  updateSession(db, actor, parseId(params.id), await parseBody(req, sessionUpdate)),
);

export const DELETE = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  deleteSession(db, actor, parseId(params.id)),
);
