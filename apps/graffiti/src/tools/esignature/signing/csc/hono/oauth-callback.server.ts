import { resolveCscAlgorithmPolicy } from "@graffiti/server/signing/csc/algorithm-resolver.ts";
import { encodeCscCertChain } from "@graffiti/server/signing/csc/cert-chain.ts";
import { encryptCscToken } from "@graffiti/server/signing/csc/ciphers.ts";
import {
  cscCredentialsInfo,
  cscCredentialsList,
} from "@graffiti/server/signing/csc/client/credentials.ts";
import { exchangeCscAuthorizationCode } from "@graffiti/server/signing/csc/client/oauth.ts";
import { setCscBlockingErrorCookie } from "@graffiti/server/signing/csc/cookies/blocking-error-cookie.ts";
import type { TCscOAuthFlowPayload } from "@graffiti/server/signing/csc/cookies/oauth-flow-cookie.ts";
import {
  clearCscOAuthFlowCookie,
  getCscOAuthFlowCookie,
} from "@graffiti/server/signing/csc/cookies/oauth-flow-cookie.ts";
import { setCscSadSessionCookie } from "@graffiti/server/signing/csc/cookies/sad-session-cookie.ts";
import { setCscServiceSessionCookie } from "@graffiti/server/signing/csc/cookies/service-session-cookie.ts";
import type { HonoCscEnv } from "@graffiti/server/signing/csc/hono/context.ts";
import { getCscTransport } from "@graffiti/server/signing/csc/transport.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { extractRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { formatSigningLink } from "@graffiti/shared/utils/recipients.ts";
import { sValidator } from "@hono/standard-validator";
import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import { z } from "zod";

import { db } from "../../../../../../db/client";
import { documentAuditLogs, recipients } from "../../../../../../db/schema/index";
import { lockEnvelope } from "../../../documents/lock-envelope.server";
import { getRecipientByToken } from "../../get-recipient-by-token.server";
import { loadCscCredential, upsertCscCredential } from "../credential.server";
import { updateCscSessionWithSad } from "../sign-session.server";

/**
 * `GET /api/csc/oauth/callback` — landing point for the recipient's return
 * from the TSP after the round-trip initiated by `oauth-authorize`. Reads
 * the `csc_oauth_flow` cookie, verifies CSRF, exchanges the code, and
 * branches on the cookie's `scope`:
 *
 * - `service`: pulls `credentials/list` + `credentials/info`, validates the
 *   cert + algorithm policy, persists the `CscCredential` row + service
 *   token, sets the `csc_service_session` cookie, and redirects to
 *   `/sign/{token}`. Blocking validation errors (empty list, bad cert,
 *   refused algorithm) round-trip via the `csc_blocking_error` cookie so the
 *   signing-page loader can render a stable error UI.
 * - `credential`: exchanges code → SAD, stamps it onto the existing
 *   `CscSession`, sets the `csc_sad_session` cookie, and redirects to
 *   `/sign/{token}`. Credential-scope failures bubble to `.onError` — the
 *   recipient simply re-clicks Sign.
 *
 * Non-blocking errors bubble to the parent app's `.onError` (see
 * `./index.ts`) — mirrors `oauth-authorize.ts`.
 */

const ZCallbackQuerySchema = z.object({
  state: z.string().min(1),
  code: z.string().min(1).optional(),
  error: z.string().min(1).optional(),
  error_description: z.string().optional(),
});

const BLOCKING_SERVICE_ERROR_CODES = new Set<string>([
  AppErrorCode.CSC_CREDENTIAL_LIST_EMPTY,
  AppErrorCode.CSC_CERT_INVALID,
  AppErrorCode.CSC_ALGORITHM_REFUSED,
]);

const isBlockingServiceError = (code: string): boolean => BLOCKING_SERVICE_ERROR_CODES.has(code);

export const cscOAuthCallbackRoute = new Hono<HonoCscEnv>().get(
  "/",
  sValidator("query", ZCallbackQuerySchema),
  async (c) => {
    const query = c.req.valid("query");

    const cookie = await getCscOAuthFlowCookie(c);

    if (!cookie) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "CSC OAuth flow cookie missing or expired.",
      });
    }

    if (query.state !== cookie.state) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "CSC OAuth callback state mismatch — possible CSRF.",
      });
    }

    // The single-round-trip carrier is spent regardless of subsequent
    // outcome; clear it now so a retry restarts from `/api/csc/oauth/authorize`.
    clearCscOAuthFlowCookie(c);

    return await completeCscCallback({ c, query, cookie });
  },
);

type CompleteCscCallbackOptions = {
  c: Context<HonoCscEnv>;
  query: z.infer<typeof ZCallbackQuerySchema>;
  cookie: TCscOAuthFlowPayload;
};

const completeCscCallback = async ({ c, query, cookie }: CompleteCscCallbackOptions) => {
  const logger = c.get("logger");

  const signingLink = formatSigningLink(cookie.recipientToken);

  if (query.error) {
    throw new AppError(AppErrorCode.CSC_REQUEST_FAILED, {
      message: `CSC TSP returned OAuth error: ${query.error}${query.error_description ? " — " + query.error_description : ""}`,
    });
  }

  if (!query.code) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "CSC OAuth callback missing code parameter.",
    });
  }

  const transport = await getCscTransport();

  const recipient = await getRecipientByToken({ token: cookie.recipientToken }).catch(() => null);

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found for CSC OAuth flow cookie.",
    });
  }

  if (cookie.scope === "service") {
    const tokens = await exchangeCscAuthorizationCode({
      client: transport.oauthClient,
      oauthBaseUrl: transport.oauthBaseUrl,
      code: query.code,
      codeVerifier: cookie.codeVerifier,
    });

    try {
      const listResp = await cscCredentialsList({
        baseUrl: transport.serviceBaseUrl,
        accessToken: tokens.accessToken(),
      });

      // V1 picks the first credential per spec section "Out of scope for
      // V1": multi-credential selection UI lands in a later iteration.
      const credentialId = listResp.credentialIDs[0];

      const infoResp = await cscCredentialsInfo({
        baseUrl: transport.serviceBaseUrl,
        accessToken: tokens.accessToken(),
        credentialID: credentialId,
        certificates: "chain",
        certInfo: true,
      });

      const policy = resolveCscAlgorithmPolicy(infoResp);

      if (!infoResp.cert.certificates || infoResp.cert.certificates.length === 0) {
        throw new AppError(AppErrorCode.CSC_CERT_INVALID, {
          message: "CSC credential info response omitted required certificate chain.",
        });
      }

      const certCache = encodeCscCertChain(infoResp.cert.certificates);
      const serviceTokenCiphertext = encryptCscToken(tokens.accessToken());
      const serviceTokenExpiresAt = tokens.accessTokenExpiresAt();

      await db.transaction(async (tx) => {
        await lockEnvelope(tx, recipient.envelopeId);

        // The person came back from the provider with a link that may have been replaced while they were away. Their
        // certificate must not end up on whoever signs instead.
        const lockedRecipient = await tx.query.recipients.findFirst({
          where: and(eq(recipients.id, recipient.id), eq(recipients.token, cookie.recipientToken)),
          columns: {
            id: true,
          },
        });

        if (!lockedRecipient) {
          throw new AppError(AppErrorCode.NOT_FOUND, {
            message: "Recipient not found for CSC OAuth flow cookie.",
          });
        }

        await upsertCscCredential(tx, {
          recipientId: recipient.id,
          providerId: transport.serviceBaseUrl,
          credentialId,
          certCache,
          signatureAlgorithm: policy.signAlgoOid,
          keyType: policy.keyType,
          digestAlgorithm: policy.digestAlgorithm,
          keyLenBits: policy.keyLenBits,
          serviceTokenCiphertext,
          serviceTokenExpiresAt,
        });
      });

      await setCscServiceSessionCookie({
        c,
        recipientToken: cookie.recipientToken,
        ttlSeconds: tokens.accessTokenExpiresInSeconds(),
      });

      await db.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATED,
          envelopeId: recipient.envelopeId,
          user: { name: recipient.name, email: recipient.email },
          requestMetadata: extractRequestMetadata(c.req.raw.headers),
          data: {
            recipientEmail: recipient.email,
            recipientName: recipient.name,
            recipientId: recipient.id,
            recipientRole: recipient.role,
            providerId: transport.serviceBaseUrl,
            credentialId,
            signatureAlgorithm: policy.signAlgoOid,
            digestAlgorithm: policy.digestAlgorithm,
          },
        }),
      );

      logger.info({
        event: "csc.oauth.callback.service.complete",
        recipientId: recipient.id,
      });

      return c.redirect(signingLink, 302);
    } catch (error) {
      if (error instanceof AppError && isBlockingServiceError(error.code)) {
        await setCscBlockingErrorCookie({
          c,
          payload: { code: error.code, recipientToken: cookie.recipientToken },
        });

        await db.insert(documentAuditLogs).values(
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATION_FAILED,
            envelopeId: recipient.envelopeId,
            user: { name: recipient.name, email: recipient.email },
            requestMetadata: extractRequestMetadata(c.req.raw.headers),
            data: {
              recipientEmail: recipient.email,
              recipientName: recipient.name,
              recipientId: recipient.id,
              recipientRole: recipient.role,
              providerId: transport.serviceBaseUrl,
              reason: error.code,
            },
          }),
        );

        logger.warn({
          event: "csc.oauth.callback.service.blocking",
          recipientId: recipient.id,
          code: error.code,
        });

        return c.redirect(signingLink, 302);
      }

      throw error;
    }
  }

  if (!cookie.sessionId) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "CSC credential-scope OAuth callback missing sessionId in cookie.",
    });
  }

  const tokens = await exchangeCscAuthorizationCode({
    client: transport.oauthClient,
    oauthBaseUrl: transport.oauthBaseUrl,
    code: query.code,
    codeVerifier: cookie.codeVerifier,
  });

  // CSC §8.3.3 says credential-scope returns `token_type === 'SAD'`. We
  // don't hard-fail on a divergent label — the binding is by scope + hash,
  // not by `token_type` — but we log so operator metrics can spot loose
  // TSPs.
  if (tokens.tokenType() !== "SAD") {
    logger.warn({
      event: "csc.oauth.callback.credential.unexpected_token_type",
      actual: tokens.tokenType(),
    });
  }

  const sadCiphertext = encryptCscToken(tokens.accessToken());
  const sadExpiresAt = tokens.accessTokenExpiresAt();

  await updateCscSessionWithSad({
    sessionId: cookie.sessionId,
    encryptedSad: sadCiphertext,
    sadExpiresAt,
  });

  await setCscSadSessionCookie({
    c,
    sessionId: cookie.sessionId,
    expiresAt: sadExpiresAt,
  });

  const credential = await loadCscCredential(recipient.id);

  if (!credential) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "CSC credential missing at credential-scope callback.",
    });
  }

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHORIZED,
      envelopeId: recipient.envelopeId,
      user: { name: recipient.name, email: recipient.email },
      requestMetadata: extractRequestMetadata(c.req.raw.headers),
      data: {
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        recipientId: recipient.id,
        recipientRole: recipient.role,
        providerId: credential.providerId,
        credentialId: credential.credentialId,
        sessionId: cookie.sessionId,
        sadExpiresAt,
      },
    }),
  );

  logger.info({
    event: "csc.oauth.callback.credential.complete",
    recipientId: recipient.id,
    sessionId: cookie.sessionId,
  });

  return c.redirect(signingLink, 302);
};
