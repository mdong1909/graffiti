import { AppError, AppErrorCode, genericErrorCodeToTrpcErrorCodeMap } from "../errors/app-error.ts";
import { isRefusedRead } from "./refusedRead.ts";

/** Refusals that pass with time: slow down, or the server gave up waiting. */
const PASSING_STATUSES: ReadonlySet<number> = new Set([408, 425, 429]);

/**
 * Whether `error` is the server saying no to a write (not allowed, not valid, no such record, too late), so sending
 * the same thing again would get the same answer. A lost connection, a crash and a rate limit are not: those are
 * worth another try.
 */
export const isRefusedWrite = (error: unknown): boolean => {
  const { code } = AppError.parseError(error);

  // fate has no code of its own for a rate limit, and sends it as a bad request.
  if (code === AppErrorCode.TOO_MANY_REQUESTS) {
    return false;
  }

  if (isRefusedRead(error)) {
    return true;
  }

  const status = readStatus(error) ?? genericErrorCodeToTrpcErrorCodeMap[code]?.status;

  return status !== undefined && status >= 400 && status < 500 && !PASSING_STATUSES.has(status);
};

const readStatus = (error: unknown) =>
  error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : undefined;
