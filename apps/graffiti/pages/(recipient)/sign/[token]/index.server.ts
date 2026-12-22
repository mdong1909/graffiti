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
import { DocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { eq } from "drizzle-orm";
import { match } from "ts-pattern";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { toHref } from "~/client/url/href";
import { assertSenderNotDisabled } from "~/server/user/assert-user-not-disabled";
import { getUserByEmail } from "~/server/user/get-user-by-email";
import { getEnvelopeForRecipientSigning } from "~/tools/esignature/signing/get-envelope-for-recipient-signing.server";
import { getEnvelopeRequiredAccessData } from "~/tools/esignature/signing/get-envelope-required-access-data.server";
import { viewedDocument } from "~/tools/esignature/signing/viewed-document.server";

import { getRequestInfo } from "../../../../src/server/request-state";
import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

type PageContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

const handleSigningLoader = async (c: PageContext, token: string) => {
  const { requestMetadata } = getRequestInfo();

  const user = getOptionalSessionState()?.user;

  const envelopeForSigning = await getEnvelopeForRecipientSigning({
    token,
    userId: user?.id,
  })
    .then((result) => {
      return {
        isDocumentAccessValid: true,
        ...result,
      } as const;
    })
    .catch(async (error_: unknown) => {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.UNAUTHORIZED) {
        const requiredAccessData = await getEnvelopeRequiredAccessData({ token });

        return {
          isDocumentAccessValid: false,
          ...requiredAccessData,
        } as const;
      }

      return null;
    });

  if (!envelopeForSigning) {
    return c.notFound();
  }

  if (!envelopeForSigning.isDocumentAccessValid) {
    return envelopeForSigning;
  }

  const { envelope, recipient, isCompleted, isRejected, isExpired, isRecipientsTurn } =
    envelopeForSigning;

  if (!isRecipientsTurn) {
    return c.redirect(`/sign/${token}/waiting`);
  }

  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
    recipientAuth: recipient.authOptions,
  });

  const isAccessAuthValid = derivedRecipientAccessAuth.every((accesssAuth) =>
    match(accesssAuth)
      .with(DocumentAccessAuth.ACCOUNT, () => user && user.email === recipient.email)
      .with(DocumentAccessAuth.TWO_FACTOR_AUTH, () => true) // Allow without account requirement
      .exhaustive(),
  );

  if (!isAccessAuthValid) {
    const recipientHasAccount = await getUserByEmail({ email: recipient.email })
      .then((foundUser) => !!foundUser)
      .catch(() => false);

    return {
      isDocumentAccessValid: false,
      recipientEmail: recipient.email,
      recipientHasAccount,
    } as const;
  }

  if (isRejected) {
    return c.redirect(`/sign/${token}/rejected`);
  }

  if (isCompleted) {
    return c.redirect(toHref(envelope.documentMeta.redirectUrl || `/sign/${token}/complete`));
  }

  if (isExpired) {
    return c.redirect(`/sign/${token}/expired`);
  }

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
          userId: true,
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
      await assertSenderNotDisabled({ userId: foundRecipient.envelope.userId });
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
