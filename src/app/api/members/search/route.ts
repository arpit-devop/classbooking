import { apiRoute } from "@/server/http";
import { searchMembers } from "@/server/services/members";

export const GET = apiRoute(async ({ req, db, actor }) =>
  searchMembers(db, actor, req.nextUrl.searchParams.get("q") ?? ""),
);
