import { formatHostCookieName, shouldUseSecureCookies } from "@graffiti/shared/constants/auth.ts";

import { getAuthSecret } from "../../../auth/auth-secret.ts";

/**
 * Shared HMAC secret + base attribute set for the CSC cookies.
 *
 * Better Auth's secret is reused so signed-cookie verification stays uniform
 * across the auth + CSC surfaces.
 */

/** HMAC secret for hono `setSignedCookie` / `getSignedCookie`. */
export const getCscCookieSecret = (): string => getAuthSecret();

/**
 * Naming maps 1:1 to the CSC OAuth scope each cookie attests:
 * - `csc_service_session` — service-scope grant (long-lived per-browser SCA
 *   attestation; lifetime = TSP `expires_in`).
 * - `csc_sad_session` — credential-scope grant in progress (in-flight signing
 *   transaction; lifetime = SAD lifetime).
 * - `csc_oauth_flow` — single-round-trip carrier across authorize → callback
 *   (scope-agnostic; both flows reuse it).
 * - `csc_blocking_error` — callback failure surface; carries an unresolvable
 *   service-scope error (e.g. empty credential list, refused algorithm) to
 *   the next `/sign/{token}` loader, read-once.
 */
export const getCscServiceSessionCookieName = () => formatHostCookieName("csc_service_session");
export const getCscSadSessionCookieName = () => formatHostCookieName("csc_sad_session");
export const getCscOAuthFlowCookieName = () => formatHostCookieName("csc_oauth_flow");
export const getCscBlockingErrorCookieName = () => formatHostCookieName("csc_blocking_error");

/**
 * The TSP redirect back and `/sign/{token}` are both top-level navigations, so
 * `SameSite=Lax` suffices. Callers add their own expiry.
 */
export const getCscCookieBaseOptions = () =>
  ({
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
  }) as const;
