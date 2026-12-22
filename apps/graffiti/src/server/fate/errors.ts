import {
  AppError,
  AppErrorCode,
  genericErrorCodeToTrpcErrorCodeMap,
} from "@graffiti/shared/errors/app-error.ts";
import type { TAppErrorJsonSchema } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { FateRequestError } from "@nkzw/fate/server";

type FateErrorCode = ConstructorParameters<typeof FateRequestError>[0];

/**
 * An `AppError` as a fate refusal. The `AppError` rides along in `issues.appError`, so the browser's
 * `AppError.parseError` reads the same code tRPC sent.
 */
export const toFateError = (error: AppError): FateRequestError => {
  const status = error.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[error.code]?.status ?? 400;

  const appError: TAppErrorJsonSchema = AppError.toJSON(error);

  return new FateRequestError(fateCodeForStatus(status), error.message, {
    issues: {
      appError,
    },
    status,
  });
};

/**
 * Runs a resolver, turning the `AppError`s the library throws into fate refusals. Any other error is thrown as it
 * is, for fate to answer "Internal server error." and pass to the server's `onError`.
 */
export const withAppErrors = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }

    const fateError = toFateError(error);

    // fate leaves refusals out of `onError`, so a library error that is really a failure is logged here, as tRPC did.
    if (fateError.status >= 500) {
      logger.error(error);
    }

    throw fateError;
  }
};

/**
 * For `.catch()` on a library lookup inside a field or a list, which answers null rather than fail the page:
 * a record the viewer may not see is null, and anything else still throws.
 */
export const nullWhenNotFound = (error: unknown): null => {
  if (error instanceof AppError && error.code === AppErrorCode.NOT_FOUND) {
    return null;
  }

  throw error;
};

const fateCodeForStatus = (status: number): FateErrorCode => {
  if (status === 401) {
    return "UNAUTHORIZED";
  }

  if (status === 403) {
    return "FORBIDDEN";
  }

  if (status === 404) {
    return "NOT_FOUND";
  }

  if (status >= 500) {
    return "INTERNAL_ERROR";
  }

  return "BAD_REQUEST";
};
