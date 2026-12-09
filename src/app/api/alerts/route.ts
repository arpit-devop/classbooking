import { apiRoute } from "@/server/http";
import { listAlerts } from "@/server/services/alerts";

export const GET = apiRoute(async ({ db, actor }) => listAlerts(db, actor));
