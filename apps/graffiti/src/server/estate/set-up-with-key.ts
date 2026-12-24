import { hashPassword } from "@graffiti/server/auth/password-hash.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TSetUpEstate } from "@graffiti/shared/types/auth/set-up-estate.ts";

import { isUniqueViolation } from "../../../db/errors";
import { DEFAULT_ESTATE_URL, setUpEstate } from "../../../db/estate";
import { isSameSecret } from "../is-same-secret";

const MIN_SETUP_KEY_LENGTH = 16;

/** A short key could be guessed on a public site, so it counts as none. */
export const isUsableSetupKey = (key: string | undefined): key is string =>
  key !== undefined && key.trim().length >= MIN_SETUP_KEY_LENGTH;

type SetUpWithKeyOptions = TSetUpEstate & {
  /**
   * `SETUP_KEY`. Without a usable one nobody can set the estate up from the browser.
   */
  expectedKey: string | undefined;
};

/**
 * Creates the estate and its first admin, with a password, for whoever holds the setup key. Only the owner of the
 * installation can set that key, so the admin's email is taken as given.
 */
export const setUpWithKey = async ({
  setupKey,
  expectedKey,
  estateName,
  name,
  email,
  password,
}: SetUpWithKeyOptions) => {
  if (!isUsableSetupKey(expectedKey) || !isSameSecret(setupKey.trim(), expectedKey.trim())) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Wrong setup key",
    });
  }

  const { isCreated, owner } = await setUpEstate({
    name: estateName,
    url: DEFAULT_ESTATE_URL,
    admin: {
      name,
      email,
      passwordHash: hashPassword(password),
    },
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: "User with this email already exists",
      });
    }

    throw error;
  });

  if (!isCreated) {
    throw new AppError(AppErrorCode.ALREADY_EXISTS, {
      message: "The estate is already set up",
    });
  }

  return owner;
};
