import { apiRoute, parseBody, parseId } from "@/server/http";
import { cancelBooking } from "@/server/services/bookings";
import { cancelInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  const { note } = await parseBody(req, cancelInput);
  return cancelBooking(db, actor, parseId(params.id), note);
});
