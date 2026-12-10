import { apiRoute, parseBody, parseId } from "@/server/http";
import { removePayRate, setPayRate } from "@/server/services/payroll";
import { payRateInput, payRateRemoval } from "@/server/validation";

export const PUT = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  await setPayRate(db, actor, parseId(params.id), await parseBody(req, payRateInput));
});

export const DELETE = apiRoute<{ id: string }>(async ({ req, params, db, actor }) => {
  const { from } = await parseBody(req, payRateRemoval);
  await removePayRate(db, actor, parseId(params.id), from);
});
