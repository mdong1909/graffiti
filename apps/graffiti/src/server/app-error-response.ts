import { AppError } from '@graffiti/lib/errors/app-error';
import type { Context } from 'hono';

/**
 * A route's answer for an `AppError` the library threw: the REST API's status for its code, and the error as
 * `AppError.toJSON` writes it, so the browser's `AppError.parseFromJSON` reads the same code. Anything else is
 * rethrown, for Void to answer 500 and log.
 */
export const appErrorResponse = (c: Context, error: unknown) => {
  if (!(error instanceof AppError)) {
    throw error;
  }

  const { status } = AppError.toRestAPIError(error);

  return c.json(AppError.toJSON(error), status);
};
