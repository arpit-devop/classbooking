import { apiRoute, parseId } from "@/server/http";
import { cancelBooking } from "@/server/services/bookings";
import { cancelInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  // The body (an optional note) may be empty.
  const text = await req.text();
  const { note } = cancelInput.parse(text ? JSON.parse(text) : {});
  return cancelBooking(db, actor, parseId(params.id), note);
});
