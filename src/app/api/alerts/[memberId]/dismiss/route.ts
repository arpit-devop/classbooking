import { apiRoute, parseId } from "@/server/http";
import { dismissAlert } from "@/server/services/alerts";

export const POST = apiRoute<{ memberId: string }>(async ({ params, db, actor }) =>
  dismissAlert(db, actor, parseId(params.memberId, "member")),
);
