import { apiRoute } from "@/server/http";
import { getPayroll } from "@/server/services/payroll";
import { payrollQuery, queryObject } from "@/server/validation";

export const GET = apiRoute(async ({ req, db, actor }) =>
  getPayroll(db, actor, payrollQuery.parse(queryObject(req.nextUrl.searchParams))),
);
