import { apiRoute, parseBody, parseId } from "@/server/http";
import { resetPassword } from "@/server/services/accounts";
import { passwordInput } from "@/server/validation";

export const POST = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  const { password } = await parseBody(req, passwordInput);
  await resetPassword(db, actor, parseId(params.id), password);
});
