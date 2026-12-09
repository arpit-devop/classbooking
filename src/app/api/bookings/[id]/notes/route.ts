import { apiRoute, parseBody, parseId } from "@/server/http";
import { addBookingNote } from "@/server/services/bookings";
import { noteInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  const { note } = await parseBody(req, noteInput);
  return addBookingNote(db, actor, parseId(params.id), note);
});
