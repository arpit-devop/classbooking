import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Actor } from "./actor";
import { getActor } from "./auth";
import { getDb } from "./db";
import { AppError } from "./errors";

/** For server components: the signed-in actor, or a redirect to /login. */
export async function pageContext() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return { actor: actor as Actor, db: getDb() };
}

/**
 * Run a service call for a page. 404s become Next's not-found page; other
 * AppErrors (e.g. 403 for an instructor opening someone else's session) are
 * returned so the page can show the server's message.
 */
export async function load<T>(fn: () => Promise<T>): Promise<{ data: T; error: null } | { data: null; error: AppError }> {
  try {
    return { data: await fn(), error: null };
  } catch (e) {
    if (e instanceof AppError) {
      if (e.status === 404) notFound();
      return { data: null, error: e };
    }
    throw e;
  }
}
