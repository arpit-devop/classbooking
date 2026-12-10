import { studioDate, studioTime } from "@/lib/time";
import { apiRoute } from "@/server/http";
import { csvResponse } from "@/server/services/csv";
import { getPayroll } from "@/server/services/payroll";
import { payrollQuery, queryObject } from "@/server/validation";

/** One row per instructor per session, so the total can be checked line by line. */
export const GET = apiRoute(async ({ req, db, actor }) => {
  const { month, lines } = await getPayroll(db, actor, payrollQuery.parse(queryObject(req.nextUrl.searchParams)));
  return csvResponse(
    `instructor-pay-${month}.csv`,
    ["Instructor", "Session date", "Start", "Class", "Role", "Minutes", "Pay (INR)"],
    lines.map((l) => [
      l.instructorName,
      studioDate(l.startsAt),
      studioTime(l.startsAt),
      l.classTitle,
      l.role === "lead" ? "Primary" : "Co-instructor",
      l.durationMin,
      l.ratePaise === null ? "No rate set" : (l.ratePaise / 100).toFixed(2),
    ]),
  );
});
