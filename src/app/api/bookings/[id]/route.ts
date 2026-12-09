import { apiRoute, parseId } from "@/server/http";
import { getBookingDetail } from "@/server/services/bookings";

export const GET = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  getBookingDetail(db, actor, parseId(params.id)),
);
