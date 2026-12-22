import { defineMiddleware } from "void";
import { getAuth, getSession } from "void/auth";

const CHANGE_PASSWORD_PATH = "/api/auth/change-password";

// Better Auth changes a password on the current one alone. With 2FA on, a current code is also
// required, so a hijacked session that knows the password can't take the account over.
export default defineMiddleware(async (c, next) => {
  if (c.req.method !== "POST" || c.req.path !== CHANGE_PASSWORD_PATH) {
    await next();

    return;
  }

  const session = getSession();

  if (!session?.user.twoFactorEnabled) {
    await next();

    return;
  }

  // Read a clone: Better Auth's handler reads the original body after this.
  const credentials = readTwoFactorCredentials(
    await c.req.raw
      .clone()
      .json()
      .catch(() => null),
  );

  if (!credentials) {
    return c.json(
      {
        code: "TWO_FACTOR_MISSING_CREDENTIALS",
        message: "A two factor code is required",
      },
      400,
    );
  }

  const auth = getAuth(c);

  // A backup code is spent here, as it would be on sign-in.
  const verification =
    credentials.type === "totp"
      ? auth.api.verifyTOTP({
          body: {
            code: credentials.code,
          },
          headers: c.req.raw.headers,
        })
      : auth.api.verifyBackupCode({
          body: {
            code: credentials.code,
            disableSession: true,
          },
          headers: c.req.raw.headers,
        });

  const isValid = await verification.then(() => true).catch(() => false);

  if (!isValid) {
    return c.json(
      {
        code: "INCORRECT_TWO_FACTOR_CODE",
        message: "The two factor code you provided is invalid",
      },
      400,
    );
  }

  await next();
});

const readTwoFactorCredentials = (body: unknown) => {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  if ("totpCode" in body && typeof body.totpCode === "string" && body.totpCode.length > 0) {
    return {
      type: "totp" as const,
      code: body.totpCode,
    };
  }

  if ("backupCode" in body && typeof body.backupCode === "string" && body.backupCode.length > 0) {
    return {
      type: "backup" as const,
      code: body.backupCode,
    };
  }

  return undefined;
};
