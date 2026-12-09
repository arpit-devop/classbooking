import { apiRoute } from "@/server/http";

export const GET = apiRoute(async ({ actor }) => actor);
