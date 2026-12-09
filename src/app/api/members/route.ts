import { apiRoute, parseBody } from "@/server/http";
import { createMember, listMembers } from "@/server/services/members";
import { memberInput } from "@/server/validation";

export const GET = apiRoute(async ({ req, db, actor }) => {
  const p = req.nextUrl.searchParams;
  return listMembers(db, actor, {
    q: p.get("q") ?? undefined,
    page: Number(p.get("page")) || 1,
    pageSize: Number(p.get("pageSize")) || 20,
  });
});

export const POST = apiRoute(async ({ req, db, actor }) =>
  createMember(db, actor, await parseBody(req, memberInput)),
);
