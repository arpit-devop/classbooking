import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import type { Actor } from "./actor";
import { requireActor } from "./auth";
import { getDb, type Db } from "./db";
import { AppError, badRequest, isInvalidValue, MAX_ID } from "./errors";

type Args<P> = { req: NextRequest; params: P; actor: Actor; db: Db };

/**
 * Wraps an API route: resolves the signed-in actor (401 if none), runs the
 * handler, and maps AppError / validation errors to JSON `{ error }` with the
 * right status. Authorisation itself lives in the services, so it applies no
 * matter which route or page calls them.
 */
export function apiRoute<P extends Record<string, string> = Record<string, never>>(
  fn: (args: Args<P>) => Promise<unknown>,
) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    try {
      const actor = await requireActor();
      const params = (ctx?.params ? await ctx.params : {}) as P;
      const result = await fn({ req, params, actor, db: getDb() });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path.join(".");
    return NextResponse.json(
      { error: field ? `${field}: ${issue.message}` : (issue?.message ?? "Invalid input.") },
      { status: 400 },
    );
  }
  if (isInvalidValue(err)) {
    return NextResponse.json({ error: "One of those values isn't valid." }, { status: 400 });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
}

/** An empty body counts as {}, for actions where every field is optional. */
export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    const text = await req.text();
    json = text ? JSON.parse(text) : {};
  } catch {
    throw badRequest("Request body must be JSON.");
  }
  return schema.parse(json);
}

export function parseId(value: string | undefined, what = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0 || n > MAX_ID) throw badRequest(`Invalid ${what}.`);
  return n;
}
