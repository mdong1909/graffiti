import {
  buildCscCredentialScopeAuthorizeUrl,
  buildCscServiceScopeAuthorizeUrl,
  generateCodeVerifier,
  generateState,
} from "@graffiti/server/signing/csc/client/oauth.ts";
import { setCscOAuthFlowCookie } from "@graffiti/server/signing/csc/cookies/oauth-flow-cookie.ts";
import type { HonoCscEnv } from "@graffiti/server/signing/csc/hono/context.ts";
import { getCscTransport } from "@graffiti/server/signing/csc/transport.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { sValidator } from "@hono/standard-validator";
import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import { z } from "zod";

import { db } from "../../../../../../db/client";
import { recipients } from "../../../../../../db/schema/index";
import { getOptionalSessionState } from "../../../../../server/require-session";
import { getRecipientByToken } from "../../get-recipient-by-token.server";
import { findRecipientAccess } from "../../recipient-access.server";
import { assertSignerAccess } from "../../signer-account.server";
import { loadCscCredential } from "../credential.server";
import { loadCscSession } from "../sign-session.server";

/**
 * `GET /api/csc/oauth/authorize` — initiates the CSC OAuth round-trip and
 * 302-redirects to the TSP's authorize URL with a signed `csc_oauth_flow`
 * cookie carrying the state, PKCE verifier, and recipient context the
 * callback needs to resume the flow.
 *
 * Branches on `?scope=service|credential`:
 * - `service`: authorised by recipient token; precedes credentials/list.
 * - `credential`: authorised by an active `CscSession`; binds the issued SAD
 *   to the per-item hashes captured at prep.
 *
 * Errors bubble to the parent app's `.onError` handler (see `./index.ts`).
 */

const ZAuthorizeQuerySchema = z.union([
  z.object({
    scope: z.literal("service"),
    token: z.string().min(1),
  }),
  z.object({
    scope: z.literal("credential"),
    session: z.string().min(1),
  }),
]);

export const cscOAuthAuthorizeRoute = new Hono<HonoCscEnv>().get(
  "/",
  sValidator("query", ZAuthorizeQuerySchema),
  async (c) => startCscAuthorize({ c, query: c.req.valid("query") }),
);

type StartCscAuthorizeOptions = {
  c: Context<HonoCscEnv>;
  query: z.infer<typeof ZAuthorizeQuerySchema>;
};

const startCscAuthorize = async ({ c, query }: StartCscAuthorizeOptions) => {
  const logger = c.get("logger");

  const transport = await getCscTransport();

  if (query.scope === "service") {
    const recipient = await getRecipientByToken({ token: query.token }).catch(() => null);

    if (!recipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Recipient not found for the provided token.",
      });
    }

    await assertViewerIsSigner(query.token);

    logger.info({
      event: "csc.oauth.authorize.start",
      scope: "service",
      recipientId: recipient.id,
    });

    const state = generateState();
    const codeVerifier = generateCodeVerifier();

    const authorizeUrl = buildCscServiceScopeAuthorizeUrl({
      client: transport.oauthClient,
      oauthBaseUrl: transport.oauthBaseUrl,
      state,
      codeVerifier,
    });

    await setCscOAuthFlowCookie({
      c,
      payload: {
        scope: "service",
        state,
        codeVerifier,
        recipientToken: query.token,
      },
    });

    return c.redirect(authorizeUrl.toString(), 302);
  }

  const session = await loadCscSession(query.session);

  if (!session) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "CSC session not found or already consumed.",
    });
  }

  const credential = await loadCscCredential(session.recipientId);

  if (!credential) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "CSC credential missing — service-scope OAuth must complete first.",
    });
  }

  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, session.recipientId),
    columns: { token: true },
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found for the CSC session.",
    });
  }

  await assertViewerIsSigner(recipient.token);

  logger.info({
    event: "csc.oauth.authorize.start",
    scope: "credential",
    recipientId: session.recipientId,
    sessionId: session.id,
    numSignatures: session.items.length,
  });

  const state = generateState();
  const codeVerifier = generateCodeVerifier();

  const authorizeUrl = buildCscCredentialScopeAuthorizeUrl({
    client: transport.oauthClient,
    oauthBaseUrl: transport.oauthBaseUrl,
    state,
    codeVerifier,
    credentialId: credential.credentialId,
    numSignatures: session.items.length,
    hashes: session.items.map((item) => item.hashB64),
  });

  await setCscOAuthFlowCookie({
    c,
    payload: {
      scope: "credential",
      state,
      codeVerifier,
      recipientToken: recipient.token,
      sessionId: session.id,
    },
  });

  return c.redirect(authorizeUrl.toString(), 302);
};

const assertViewerIsSigner = async (token: string) => {
  const recipient = await findRecipientAccess({
    token,
    viewerId: getOptionalSessionState()?.user.id,
  });

  if (recipient) {
    assertSignerAccess(recipient.access);
  }
};
