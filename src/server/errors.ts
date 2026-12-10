/**
 * An error whose message is safe to show to the user. Route handlers turn it
 * into a JSON response with the given HTTP status; anything else becomes a 500.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (msg: string) => new AppError(400, msg);
export const unauthorized = (msg = "Sign in to continue.") => new AppError(401, msg);
export const forbidden = (msg: string) => new AppError(403, msg);
export const notFound = (msg: string) => new AppError(404, msg);
export const conflict = (msg: string) => new AppError(409, msg);
export const unprocessable = (msg: string) => new AppError(422, msg);

/** The largest id a Postgres integer column can hold. */
export const MAX_ID = 2_147_483_647;

/**
 * Postgres couldn't store or read a value it was sent: bad text, a number out of
 * range, a malformed date, or a null byte. That is the request's fault, not ours.
 */
export function isInvalidValue(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return ["22P02", "22003", "22007", "22008", "22021"].includes(e?.code ?? e?.cause?.code ?? "");
}

/** Postgres unique_violation */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}
