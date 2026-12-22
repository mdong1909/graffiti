import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

/**
 * For `.catch()` on a team lookup whose library function refuses a non-member with `UNAUTHORIZED` rather than
 * `NOT_FOUND`: either way the viewer may not see it, so the record is left out. Anything else still throws.
 */
export const nullWhenRefused = (error: unknown): null => {
  if (
    error instanceof AppError &&
    (error.code === AppErrorCode.NOT_FOUND || error.code === AppErrorCode.UNAUTHORIZED)
  ) {
    return null;
  }

  throw error;
};
