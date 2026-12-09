import { apiRoute, parseBody, parseId } from "@/server/http";
import { addCoInstructor } from "@/server/services/sessions";
import { coInstructorInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  const { instructorId } = await parseBody(req, coInstructorInput);
  await addCoInstructor(db, actor, parseId(params.id), instructorId);
});
