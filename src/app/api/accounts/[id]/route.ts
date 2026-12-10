import { apiRoute, parseBody, parseId } from "@/server/http";
import { updateAccount } from "@/server/services/accounts";
import { accountUpdate } from "@/server/validation";

export const PATCH = apiRoute<{ id: string }>(async ({ req, params, db, actor }) =>
  updateAccount(db, actor, parseId(params.id), await parseBody(req, accountUpdate)),
);
