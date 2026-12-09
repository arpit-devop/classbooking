import { apiRoute } from "@/server/http";
import { listInstructors } from "@/server/services/sessions";

export const GET = apiRoute(async ({ db }) => listInstructors(db));
