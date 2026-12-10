import { apiRoute, parseBody } from "@/server/http";
import { createAccount, listAccounts } from "@/server/services/accounts";
import { accountInput } from "@/server/validation";

export const GET = apiRoute(async ({ db, actor }) => listAccounts(db, actor));

export const POST = apiRoute(async ({ req, db, actor }) =>
  createAccount(db, actor, await parseBody(req, accountInput)),
);
