import { apiRoute } from "@/server/http";
import { getRoomUtilization } from "@/server/services/room-utilization";
import { queryObject, utilizationQuery } from "@/server/validation";

export const GET = apiRoute(async ({ req, db, actor }) =>
  getRoomUtilization(db, actor, utilizationQuery.parse(queryObject(req.nextUrl.searchParams))),
);
