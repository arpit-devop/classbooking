import { apiRoute } from "@/server/http";
import { listRooms } from "@/server/services/sessions";

export const GET = apiRoute(async ({ db }) => listRooms(db));
