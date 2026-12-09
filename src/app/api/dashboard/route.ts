import { apiRoute } from "@/server/http";
import { getDashboard } from "@/server/services/dashboard";

export const GET = apiRoute(async ({ db, actor }) => getDashboard(db, actor));
