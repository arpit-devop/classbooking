import { apiRoute, parseId } from "@/server/http";
import { setClassArchived } from "@/server/services/classes";

export const POST = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  setClassArchived(db, actor, parseId(params.id), false),
);
