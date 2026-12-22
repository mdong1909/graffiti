import { AppError, genericErrorCodeToTrpcErrorCodeMap } from "@graffiti/shared/errors/app-error.ts";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * A route's answer for an `AppError` the library threw: its JSON form, which the browser reads back with
 * `AppError.parseFromJSON`, at the status tRPC gave it. Anything else is rethrown, for Void to answer 500 and log.
 */
export const appErrorResponse = (c: Context, error: unknown) => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  const status = error.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[error.code]?.status ?? 400;

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every status in the map, and an AppError's own, has a body.
  return c.json(AppError.toJSON(error), status as ContentfulStatusCode);
};
