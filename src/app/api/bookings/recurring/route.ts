import { apiRoute, parseBody } from "@/server/http";
import { createRecurringBookings } from "@/server/services/recurring-bookings";
import { recurringBookingInput } from "@/server/validation";

export const POST = apiRoute(async ({ req, db, actor }) =>
  createRecurringBookings(db, actor, await parseBody(req, recurringBookingInput)),
);
