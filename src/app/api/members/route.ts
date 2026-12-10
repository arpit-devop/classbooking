import { apiRoute, parseBody } from "@/server/http";
import { createMember, listMembers } from "@/server/services/members";
import { memberInput, membersQuery, queryObject } from "@/server/validation";

export const GET = apiRoute(async ({ req, db, actor }) =>
  listMembers(db, actor, membersQuery.parse(queryObject(req.nextUrl.searchParams))),
);

export const POST = apiRoute(async ({ req, db, actor }) =>
  createMember(db, actor, await parseBody(req, memberInput)),
);
