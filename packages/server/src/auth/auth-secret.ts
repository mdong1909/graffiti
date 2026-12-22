import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { getConfig } from "@graffiti/shared/utils/config.ts";

let devAuthSecret: string | null = null;

/**
 * Void signs Better Auth with a fixed secret in `void dev` when `BETTER_AUTH_SECRET` is unset.
 * Package code cannot ask `getAuth(c)` for the resolved secret, so the app registers that same
 * fallback, and only in a development build.
 */
export const setDevAuthSecret = (secret: string | null) => {
  devAuthSecret = secret;
};

export const getAuthSecret = (): string => {
  const secret = getConfig().BETTER_AUTH_SECRET ?? devAuthSecret;

  if (!secret) {
    throw new AppError(AppErrorCode.MISSING_ENV_VAR, {
      message: 'Required environment variable "BETTER_AUTH_SECRET" is unset.',
    });
  }

  return secret;
};
