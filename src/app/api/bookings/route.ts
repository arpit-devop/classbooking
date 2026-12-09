import { apiRoute, parseBody } from "@/server/http";
import { searchBookings } from "@/server/services/booking-search";
import { createBooking } from "@/server/services/bookings";
import { bookingInput, bookingQuery, queryObject } from "@/server/validation";

export const GET = apiRoute(async ({ req, db, actor }) =>
  searchBookings(db, actor, bookingQuery.parse(queryObject(req.nextUrl.searchParams))),
);

export const POST = apiRoute(async ({ req, db, actor }) =>
  createBooking(db, actor, await parseBody(req, bookingInput)),
);
