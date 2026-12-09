import { apiRoute, parseBody, parseId } from "@/server/http";
import { createClass, listClasses } from "@/server/services/classes";
import { classInput } from "@/server/validation";

export const GET = apiRoute(async ({ req, db }) =>
  listClasses(db, { includeArchived: req.nextUrl.searchParams.get("archived") === "1" }),
);

export const POST = apiRoute(async ({ req, db, actor }) =>
  createClass(db, actor, await parseBody(req, classInput)),
);
