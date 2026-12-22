import { AppError, genericErrorCodeToTrpcErrorCodeMap } from "@graffiti/shared/errors/app-error.ts";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * An `AppError` as a route's JSON answer, `{ appError }`, with its status, so the browser reads the library's code
 * as it did from tRPC. Anything else is thrown on.
 */
export const appErrorResponse = (c: Context, error: unknown) => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  const status = error.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[error.code]?.status ?? 400;

  return c.json(
    {
      appError: AppError.toJSON(error),
    },
    toContentfulStatus(status),
  );
};

const toContentfulStatus = (status: number): ContentfulStatusCode => {
  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502
  ) {
    return status;
  }

  return status >= 500 ? 500 : 400;
};
