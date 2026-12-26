import { db } from "@db/client";
import { cscSessions, recipients } from "@db/schema/index";
import {
  expiredCscBlockingErrorCookieHeader,
  readCscBlockingErrorFromRequest,
} from "@graffiti/server/signing/csc/cookies/blocking-error-cookie.ts";
import { readCscSadSessionFromRequest } from "@graffiti/server/signing/csc/cookies/sad-session-cookie.ts";
import { readCscServiceSessionFromRequest } from "@graffiti/server/signing/csc/cookies/service-session-cookie.ts";
import { IS_INSTANCE_CSC_MODE } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { toHref } from "~/client/url/href";
import { findRecentSignIn, getConfirmationMethods } from "~/server/auth/identity-confirmation";
import { assertSenderNotDisabled } from "~/server/user/assert-user-not-disabled";
import { getEnvelopeForRecipientSigning } from "~/tools/esignature/signing/get-envelope-for-recipient-signing.server";
import { findRecipientAccess } from "~/tools/esignature/signing/recipient-access.server";
import { viewedDocument } from "~/tools/esignature/signing/viewed-document.server";

import { getRequestInfo } from "../../../../src/server/request-state";
import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

type PageContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

const handleSigningLoader = async (c: PageContext, token: string) => {
  const { requestMetadata } = getRequestInfo();

  const sessionState = getOptionalSessionState();
  const user = sessionState?.user;

  const recipientAccess = await findRecipientAccess({
    token,
    viewerId: user?.id,
  });

  if (!recipientAccess) {
    return c.notFound();
  }

  if (recipientAccess.access !== "ALLOWED") {
    return {
      isDocumentAccessValid: false,
      reason: recipientAccess.access,
    } as const;
  }

  const envelopeForSigning = await getEnvelopeForRecipientSigning({
    token,
  }).catch(() => null);

  if (!envelopeForSigning) {
    return c.notFound();
  }

  const { envelope, recipient, isCompleted, isRejected, isExpired, isRecipientsTurn } =
    envelopeForSigning;

  // Shown before anything else: whose turn it is and when their link runs out no longer matter.
  if (envelope.status === DocumentStatus.CANCELLED) {
    return {
      isDocumentAccessValid: true,
      cancelledTitle: envelope.title,
    } as const;
  }

  if (!isRecipientsTurn) {
    return c.redirect(`/sign/${token}/waiting`);
  }

  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
    recipientAuth: recipient.authOptions,
  });

  if (isRejected) {
    return c.redirect(`/sign/${token}/rejected`);
  }

  if (isCompleted) {
    return c.redirect(toHref(`/sign/${token}/complete`));
  }

  if (isExpired) {
    return c.redirect(`/sign/${token}/expired`);
  }

  const { signer } = recipientAccess;

  // How they will confirm at the end. Null for a vendor, who signs by link.
  const confirmation =
    signer.type === "ACCOUNT" ? await getConfirmationMethods(signer.userId) : null;

  // Asked for before the contract is shown, not once it has been read and filled in.
  if (confirmation && !confirmation.hasPassword && !confirmation.hasPasskey) {
    return {
      isDocumentAccessValid: true,
      isPasskeyNeeded: true,
    } as const;
  }

  // Until when the way they signed in saves them from confirming. A remote signature always takes a confirmation.
  const recentSignIn =
    confirmation && sessionState && !isTspEnvelope(envelope)
      ? await findRecentSignIn(db, {
          userId: sessionState.user.id,
          sessionId: sessionState.session.id,
        })
      : null;

  await viewedDocument({
    token,
    requestMetadata,
    recipientAccessAuth: derivedRecipientAccessAuth,
  }).catch(() => null);

  // CSC / TSP routing. TSP envelopes have three terminal recipient-page
  // states beyond the normal signing UI:
  //   1. `blocked` — service-scope OAuth returned a hard error (set by the
  //      callback as a one-shot `csc_blocking_error` cookie).
  //   2. `signing-in-progress` — credential-scope OAuth completed, SAD is
  //      attached server-side, page auto-fires the sync sign mutation.
  //   3. pre-auth — no service token yet, kick the recipient into
  //      service-scope OAuth.
  // The fourth state (service session valid, no SAD, no blocking error) falls
  // through to the normal signing UI.
  if (IS_INSTANCE_CSC_MODE() && isTspEnvelope(envelope)) {
    const blockingError = await readCscBlockingErrorFromRequest(c.req.raw);

    if (blockingError && blockingError.recipientToken === token) {
      // One-shot cookie: clear it now that the page is about to show the error.
      c.header("Set-Cookie", expiredCscBlockingErrorCookieHeader(), { append: true });

      return {
        isDocumentAccessValid: true,
        isPasskeyNeeded: false,
        confirmation,
        envelopeForSigning,
        csc: { state: "blocked", code: blockingError.code } as const,
      } as const;
    }

    const sadSessionId = await readCscSadSessionFromRequest(c.req.raw);

    if (sadSessionId) {
      const cscSession =
        (await db.query.cscSessions.findFirst({
          where: eq(cscSessions.id, sadSessionId),
        })) ?? null;

      const isSadSessionValid =
        cscSession !== null &&
        cscSession.recipientId === recipient.id &&
        cscSession.encryptedSad !== null &&
        cscSession.sadExpiresAt !== null &&
        cscSession.sadExpiresAt > new Date();

      if (isSadSessionValid) {
        return {
          isDocumentAccessValid: true,
          isPasskeyNeeded: false,
          confirmation,
          envelopeForSigning,
          csc: { state: "signing-in-progress", sessionId: sadSessionId } as const,
        } as const;
      }
    }

    const serviceSessionToken = await readCscServiceSessionFromRequest(c.req.raw);

    if (serviceSessionToken !== token) {
      return c.redirect(
        `/api/csc/oauth/authorize?scope=service&token=${encodeURIComponent(token)}`,
      );
    }
  }

  return {
    isDocumentAccessValid: true,
    isPasskeyNeeded: false,
    confirmation,
    confirmedUntil: recentSignIn?.expiresAt ?? null,
    envelopeForSigning,
  } as const;
};

export const loader = defineHandler(async (c) => {
  const token = c.req.param("token");

  if (!token) {
    return c.notFound();
  }

  const foundRecipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    columns: {},
    with: {
      envelope: {
        columns: {
          id: true,
          status: true,
        },
      },
    },
  });

  if (!foundRecipient) {
    return c.notFound();
  }

  // Resolved here rather than via the token fetchers so nothing else is loaded for a disabled sender.
  try {
    if (!isDocumentCompleted(foundRecipient.envelope.status)) {
      await assertSenderNotDisabled({ envelopeId: foundRecipient.envelope.id });
    }
  } catch (error) {
    if (AppError.parseError(error).code === AppErrorCode.SENDER_DISABLED) {
      return {
        isSenderDisabled: true,
      } as const;
    }

    throw error;
  }

  const payload = await handleSigningLoader(c, token);

  if (payload instanceof Response) {
    return payload;
  }

  return {
    isSenderDisabled: false,
    payload,
  } as const;
});
