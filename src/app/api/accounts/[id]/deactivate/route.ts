import { apiRoute, parseId } from "@/server/http";
import { setAccountActive } from "@/server/services/accounts";

export const POST = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  setAccountActive(db, actor, parseId(params.id), false),
);
