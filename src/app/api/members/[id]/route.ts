import { apiRoute, parseBody, parseId } from "@/server/http";
import { updateMember } from "@/server/services/members";
import { memberInput } from "@/server/validation";

export const PATCH = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  updateMember(db, actor, parseId(params.id), await parseBody(req, memberInput.partial())),
);
