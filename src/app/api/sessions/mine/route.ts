import { apiRoute } from "@/server/http";
import { listSessions } from "@/server/services/sessions";

export const GET = apiRoute(async ({ db, actor }) => listSessions(db, actor, { mine: true }));
