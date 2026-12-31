import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { z } from "zod";

import { adapterSchema } from "../../../.void/better-auth-schema";
import authConfig from "../../../auth";
import { db } from "../../../db/client";

const ORIGIN = "http://localhost";

const ZSession = z
  .object({
    user: z.object({
      email: z.string(),
    }),
  })
  .nullable();

const createAuth = () => {
  if (typeof authConfig !== "function") {
    throw new TypeError("auth.ts no longer takes Void's defaults. Update createAuth().");
  }

  return betterAuth({
    ...authConfig({
      defaults: {
        baseURL: ORIGIN,
        basePath: "/api/auth",
        secret: "a-secret-only-the-unit-tests-use-0123456789",
        trustedOrigins: [ORIGIN],
        database: drizzleAdapter(db, { provider: "pg", schema: adapterSchema }),
      },
      env: { APP_URL: ORIGIN },
      dialect: "postgresql",
      origin: ORIGIN,
    }),
    rateLimit: {
      enabled: false,
    },
  });
};

const authByDatabase = new WeakMap<object, ReturnType<typeof createAuth>>();

/**
 * Better Auth as `auth.ts` sets it up, for tests that hand it on. Each database gets its own, because an instance
 * writes the address AI apps connect to into the first one it uses, and test files in one worker share this module.
 */
export const getTestAuth = () => {
  // `db` itself is one object whichever database it points at. Its `query` is that database's own.
  const auth = authByDatabase.get(db.query) ?? createAuth();

  authByDatabase.set(db.query, auth);

  return auth;
};

/**
 * Sends one request to Better Auth as `auth.ts` sets it up, in this process, with the `cookie` of an earlier answer
 * to stay signed in. For tests, with `createTestDb()`. Void's middleware and the rate limits don't run: they are
 * covered by `packages/testing/e2e`.
 */
export const callAuth = async (
  path: string,
  { body, cookie = "" }: { body?: unknown; cookie?: string } = {},
) => {
  return await getTestAuth().handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        cookie,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
};

/** What the browser would send back after `response`. */
export const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

/** Whose session `cookie` is, or `null` when it opens none. */
export const sessionEmailOf = async (cookie: string) => {
  const session = ZSession.parse(await (await callAuth("/get-session", { cookie })).json());

  return session?.user.email ?? null;
};
