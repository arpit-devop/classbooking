import { apiRoute, parseId } from "@/server/http";
import { formatTimestamp, studioDate, studioTime } from "@/lib/time";
import { STATUS_LABEL } from "@/server/domain/booking-rules";
import { listSessionBookings } from "@/server/services/bookings";
import { toCsv } from "@/server/services/csv";
import { getSession } from "@/server/services/sessions";

export const GET = apiRoute<{ id: string }>(async ({ params, db, actor }) => {
  const id = parseId(params.id);
  const session = await getSession(db, actor, id);
  const rows = await listSessionBookings(db, actor, id);
  const csv = toCsv(
    ["Class", "Session date", "Start", "Member", "Email", "Booked at", "Final status"],
    rows.map((r) => [
      session.classTitle,
      studioDate(session.startsAt),
      studioTime(session.startsAt),
      r.memberName,
      r.memberEmail,
      formatTimestamp(r.createdAt),
      STATUS_LABEL[r.status],
    ]),
  );
  const slug = session.classTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${slug}-${studioDate(session.startsAt)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
