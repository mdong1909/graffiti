import type { Context } from "hono";
import { setSignedCookie } from "hono/cookie";
import { parseSigned, serialize } from "hono/utils/cookie";
import { z } from "zod";

import {
  getCscBlockingErrorCookieName,
  getCscCookieBaseOptions,
  getCscCookieSecret,
} from "./shared.ts";

/**
 * `csc_blocking_error` — one-shot surface for service-scope OAuth callback
 * failures the recipient can't self-resolve (empty credential list, invalid
 * cert, refused algorithm, etc.). The `/sign/{token}` loader reads + clears
 * it on next visit so no error state rides on URL query params.
 */

const CSC_BLOCKING_ERROR_MAX_AGE_SECONDS = 60 * 10; // 10 minutes — matches the other short-lived CSC cookies.

const ZCscBlockingErrorPayloadSchema = z.object({
  /** `AppErrorCode` value, e.g. `'CSC_CREDENTIAL_LIST_EMPTY'`. */
  code: z.string().min(1),
  /** Recipient token from `/sign/{token}`; loader scopes the error to its recipient. */
  recipientToken: z.string().min(1),
});

export type TCscBlockingErrorPayload = z.infer<typeof ZCscBlockingErrorPayloadSchema>;

type SetCscBlockingErrorCookieOptions = {
  c: Context;
  payload: TCscBlockingErrorPayload;
};

export const setCscBlockingErrorCookie = async (
  options: SetCscBlockingErrorCookieOptions,
): Promise<void> => {
  const { c, payload } = options;

  await setSignedCookie(
    c,
    getCscBlockingErrorCookieName(),
    JSON.stringify(payload),
    getCscCookieSecret(),
    {
      ...getCscCookieBaseOptions(),
      maxAge: CSC_BLOCKING_ERROR_MAX_AGE_SECONDS,
    },
  );
};

/**
 * The cookie is advisory (it only decides which error banner to show), so a
 * malformed payload is treated the same as a missing one rather than failing
 * the request.
 */
const parseCscBlockingErrorPayload = (
  raw: string | undefined | false,
): TCscBlockingErrorPayload | null => {
  if (typeof raw !== "string") {
    return null;
  }

  try {
    const result = ZCscBlockingErrorPayloadSchema.safeParse(JSON.parse(raw));

    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

/**
 * Remix-compatible reader: parses + HMAC-verifies the blocking-error cookie
 * from the raw `Cookie` header on a standard `Request`. Same `null` semantics
 * as `getCscBlockingErrorCookie`.
 */
export const readCscBlockingErrorFromRequest = async (
  request: Request,
): Promise<TCscBlockingErrorPayload | null> => {
  const cookieHeader = request.headers.get("cookie");

  if (!cookieHeader) {
    return null;
  }

  const parsed = await parseSigned(
    cookieHeader,
    getCscCookieSecret(),
    getCscBlockingErrorCookieName(),
  );

  return parseCscBlockingErrorPayload(parsed[getCscBlockingErrorCookieName()]);
};

/**
 * `Set-Cookie` header value that expires the cookie immediately. Remix loaders
 * attach it to the response after reading the cookie once, since they have no
 * Hono context to call `deleteCookie` on.
 */
export const expiredCscBlockingErrorCookieHeader = (): string => {
  return serialize(getCscBlockingErrorCookieName(), "", {
    ...getCscCookieBaseOptions(),
    maxAge: 0,
  });
};
