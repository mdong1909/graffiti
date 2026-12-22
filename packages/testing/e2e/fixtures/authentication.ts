import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { db } from "@graffiti/db/node";
import { accounts } from "@graffiti/db/schema";
import type { Page } from "@playwright/test";
import { and, eq } from "drizzle-orm";

import { getAppUrl } from "./app-url";
import { readJson } from "./json";

// Playwright's `APIRequestContext` never sends `Origin`, and Better Auth refuses a cookie-authenticated
// mutation from an origin it doesn't trust.
export const WEBAPP_ORIGIN_HEADERS = {
  Origin: new URL(getAppUrl()).origin,
} as const;

// `auth.ts` lets a request carrying `AUTH_TRUSTED_KEY` past Better Auth's rate limits, so parallel
// workers signing in from one address aren't throttled.
const authHeaders = () => {
  const trustedKey = process.env.AUTH_TRUSTED_KEY;

  return trustedKey
    ? { ...WEBAPP_ORIGIN_HEADERS, "x-auth-trusted-key": trustedKey }
    : WEBAPP_ORIGIN_HEADERS;
};

type LoginOptions = {
  page: Page;
  email?: string;
  password?: string;

  /**
   * Where to navigate after login. `null` stays put, for a spec that only calls the API: loading and
   * hydrating a page per sign-in is most of such a spec's time under parallel load.
   */
  redirectPath?: string | null;
};

export const apiSignin = async ({
  page,
  email = "example@graffiti.test",
  password = "password",
  redirectPath = "/",
}: LoginOptions) => {
  const { request } = page.context();

  const response = await request.post(`${getAppUrl()}/api/auth/sign-in/email`, {
    headers: authHeaders(),
    data: {
      email,
      password,
    },
  });

  if (!response.ok()) {
    throw new Error(
      `Sign in as ${email} failed with ${response.status()}: ${await response.text()}`,
    );
  }

  if (redirectPath === null) {
    return;
  }

  await page.goto(`${getAppUrl()}${redirectPath}`);
};

type LogoutOptions = {
  page: Page;

  /**
   * Where to navigate afterwards. By default the page stays put, since the next step is usually another sign-in.
   */
  redirectPath?: string | null;
};

export const apiSignout = async ({ page, redirectPath = null }: LogoutOptions) => {
  const { request } = page.context();

  await request.post(`${getAppUrl()}/api/auth/sign-out`, {
    headers: authHeaders(),
  });

  if (redirectPath === null) {
    return;
  }

  await page.goto(`${getAppUrl()}${redirectPath}`);
};

export const checkSessionValid = async (page: Page): Promise<boolean> => {
  const { request } = page.context();

  const response = await request.get(`${getAppUrl()}/api/auth/get-session`);

  const session = await readJson<{ session?: { id: number } } | null>(response);

  return session?.session !== undefined;
};

/** Better Auth keeps the password on the `credential` account; a user without one signs in some other way. */
export const removeUserPassword = async (userId: number) => {
  await db
    .delete(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")));
};

export const getUserPasswordHash = async (userId: number) => {
  const account = await db.query.accounts.findFirst({
    where: and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")),
    columns: {
      password: true,
    },
  });

  return account?.password ?? null;
};

/**
 * Enrolls an authenticator for the signed-in user the way the settings page does: enable with the
 * password, then confirm with a first code. Returns the raw secret for `getCurrentTotpCode`.
 */
export const apiEnableTwoFactor = async ({ page, password }: { page: Page; password: string }) => {
  const { request } = page.context();

  const enableResponse = await request.post(`${getAppUrl()}/api/auth/two-factor/enable`, {
    headers: authHeaders(),
    data: {
      password,
    },
  });

  const { totpURI } = await readJson<{ totpURI: string }>(enableResponse);

  const encodedSecret = new URL(totpURI).searchParams.get("secret");

  if (!encodedSecret) {
    throw new Error(`The TOTP URI has no secret: ${totpURI}`);
  }

  const secret = base32.decode(encodedSecret);

  const verifyResponse = await request.post(`${getAppUrl()}/api/auth/two-factor/verify-totp`, {
    headers: authHeaders(),
    data: {
      code: await getCurrentTotpCode(secret),
    },
  });

  if (!verifyResponse.ok()) {
    throw new Error(
      `Confirming 2FA failed with ${verifyResponse.status()}: ${await verifyResponse.text()}`,
    );
  }

  return { secret };
};

export const getCurrentTotpCode = async (secret: Uint8Array) => {
  return await createOTP(secret, { digits: 6, period: 30 }).totp();
};
