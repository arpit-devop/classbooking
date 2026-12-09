import { apiRoute, parseBody, parseId } from "@/server/http";
import { createSession, listSessions } from "@/server/services/sessions";
import { sessionInput } from "@/server/validation";

export const GET = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  listSessions(db, actor, { classId: parseId(params.id) }),
);

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  createSession(db, actor, { classId: parseId(params.id), ...(await parseBody(req, sessionInput)) }),
);
