/** What fate's server answers when asking again can't help: no such record, or not for this person. */
const REFUSED: ReadonlySet<unknown> = new Set([
  "NOT_FOUND",
  "FORBIDDEN",
  "UNAUTHORIZED",
  "BAD_REQUEST",
  "VALIDATION_ERROR",
]);

/**
 * Whether `error` is the server's answer to a read, rather than a failure to give one: the record
 * doesn't exist, or it isn't for whoever asked. Asking again by itself would get the same.
 */
export function isRefusedRead(error: unknown): boolean {
  return error instanceof Error && "code" in error && REFUSED.has(error.code);
}
