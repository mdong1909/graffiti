import { IS_INSTANCE_CSC_MODE, getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { requireConfig } from "@graffiti/shared/utils/config.ts";
import type { OAuth2Client } from "arctic";

import { cscInfo } from "./client/info.ts";
import { createCscOAuthClient } from "./client/oauth.ts";
import type { TCscInfoResponse } from "./client/types.ts";
import { isEnvTsaConfigured } from "./tsa-resolver.ts";

/**
 * Lazily-built, globally-cached CSC transport.
 *
 * Boot-discovers `cscInfo` (§11.1) once, caches the OAuth base URL +
 * `signatures/timestamp` capability, and exposes a configured arctic
 * `OAuth2Client`. Env + discovery are gated at construction so a
 * misconfigured instance fails at the first call site, not at sign time.
 *
 * Cached on `globalThis` so Hono routes and Remix loaders share one instance
 * across bundles.
 *
 * A failed build is **not** cached — the next caller retries. This keeps a
 * transient discovery hiccup from permanently breaking the transport while
 * still amortising the success path to one round-trip per process.
 */

const DISCOVERY_TIMEOUT_MS = 10_000;

const CSC_TIMESTAMP_METHOD = "signatures/timestamp";

export type CscTransport = {
  /** Service base URI from `SIGNING_CSC_PROVIDER_BASE_URL`. */
  serviceBaseUrl: string;
  /** OAuth base URI from `info.oauth2` (§11.1). MAY differ from `serviceBaseUrl`. */
  oauthBaseUrl: string;
  /** Pre-configured arctic client bound to the TSP's OAuth registration. */
  oauthClient: OAuth2Client;
  /**
   * Graffiti's callback URL registered with the TSP. Derived from
   * `getAppUrl` and the fixed `/api/csc/oauth/callback` mount —
   * mirrors `packages/auth/server/config.ts` for the sign-in OAuth providers.
   * Operators must register this exact URL with the TSP.
   */
  oauthRedirectUri: string;
  /** True when the TSP advertises `signatures/timestamp` in `info.methods`. */
  supportsTimestamp: boolean;
  /** Raw discovery response, exposed for callers needing other fields (`name`, `region`, `lang`). */
  info: TCscInfoResponse;
};

declare global {
  var __documenso_csc_transport__: CscTransport | undefined;
  var __documenso_csc_transport_promise__: Promise<CscTransport> | undefined;
}

/**
 * Get the current CSC transport, building + caching it on first call.
 *
 * Throws:
 * - `NOT_SETUP` — instance is not in CSC mode, or a required env var is unset.
 * - `CSC_PROVIDER_INFO_FAILED` — `info` discovery failed or response omits
 *   the REQUIRED `oauth2` base URL.
 *
 * Safe to call concurrently — a second call during in-flight discovery
 * awaits the same promise instead of starting a duplicate request.
 */
export const getCscTransport = async (): Promise<CscTransport> => {
  if (globalThis.__documenso_csc_transport__) {
    return globalThis.__documenso_csc_transport__;
  }

  if (!globalThis.__documenso_csc_transport_promise__) {
    globalThis.__documenso_csc_transport_promise__ = buildCscTransport()
      .then((transport) => {
        globalThis.__documenso_csc_transport__ = transport;
        return transport;
      })
      .finally(() => {
        globalThis.__documenso_csc_transport_promise__ = undefined;
      });
  }

  return await globalThis.__documenso_csc_transport_promise__;
};

const buildCscTransport = async (): Promise<CscTransport> => {
  if (!IS_INSTANCE_CSC_MODE()) {
    throw new AppError(AppErrorCode.NOT_SETUP, {
      message: 'CSC transport requested but getSigningTransport is not "csc".',
    });
  }

  const serviceBaseUrl = requireConfig("SIGNING_CSC_PROVIDER_BASE_URL");
  const clientId = requireConfig("SIGNING_CSC_OAUTH_CLIENT_ID");
  const clientSecret = requireConfig("SIGNING_CSC_OAUTH_CLIENT_SECRET");
  const oauthRedirectUri = `${getAppUrl()}/api/csc/oauth/callback`;

  const oauthClient = createCscOAuthClient({
    clientId,
    clientSecret,
    redirectUri: oauthRedirectUri,
  });

  const info = await cscInfo({
    baseUrl: serviceBaseUrl,
    signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
  });

  if (!info.oauth2) {
    throw new AppError(AppErrorCode.CSC_PROVIDER_INFO_FAILED, {
      message:
        "CSC TSP info response omits the required `oauth2` base URL. CSC QES V1 only supports OAuth-based authorization (§8.3) — non-OAuth TSPs are not compatible.",
    });
  }

  const supportsTimestamp = info.methods.includes(CSC_TIMESTAMP_METHOD);

  // Boot-time TSA invariant: `getSigningTimestampAuthority` is
  // required unconditionally in CSC mode. Sign-time B-T can use the TSP's
  // own `signatures/timestamp` endpoint when advertised, but seal-time
  // B-LTA archival is env-only by design (operators should pin a dedicated
  // qualified archival TSA — see `resolveCscSealTimeTsa`). Without env, an
  // envelope would sign successfully and then hang in
  // WAITING_FOR_SIGNATURE_COMPLETION when the seal job throws. Catch the
  // misconfiguration at boot instead so the instance refuses to start.
  if (!isEnvTsaConfigured()) {
    throw new AppError(AppErrorCode.CSC_PROVIDER_NO_TSA, {
      message:
        "getSigningTimestampAuthority is unset. AES/QES envelopes require a TSA for B-LTA archival at seal time regardless of whether the CSC TSP advertises signatures/timestamp for B-T sign-time. Configure getSigningTimestampAuthority.",
    });
  }

  return {
    serviceBaseUrl,
    oauthBaseUrl: info.oauth2,
    oauthClient,
    oauthRedirectUri,
    supportsTimestamp,
    info,
  };
};
