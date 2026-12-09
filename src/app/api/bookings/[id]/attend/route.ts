import { apiRoute, parseId } from "@/server/http";
import { settleBooking } from "@/server/services/bookings";

export const POST = apiRoute<{ id: string }>(async ({ params, db, actor }) =>
  settleBooking(db, actor, parseId(params.id), "attended"),
);
