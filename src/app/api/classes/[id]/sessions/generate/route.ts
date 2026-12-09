import { apiRoute, parseBody, parseId } from "@/server/http";
import { generateSessions } from "@/server/services/sessions";
import { generateInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  generateSessions(db, actor, { classId: parseId(params.id), ...(await parseBody(req, generateInput)) }),
);
