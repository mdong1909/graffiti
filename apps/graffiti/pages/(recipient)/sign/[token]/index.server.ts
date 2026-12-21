import { db } from '@graffiti/db';
import { DocumentSigningOrder, DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { cscSessions, recipients } from '@graffiti/db/schema';
import {
  expiredCscBlockingErrorCookieHeader,
  readCscBlockingErrorFromRequest,
} from '@graffiti/ee/server-only/signing/csc/cookies/blocking-error-cookie';
import { readCscSadSessionFromRequest } from '@graffiti/ee/server-only/signing/csc/cookies/sad-session-cookie';
import { readCscServiceSessionFromRequest } from '@graffiti/ee/server-only/signing/csc/cookies/service-session-cookie';
import { IS_INSTANCE_CSC_MODE } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { loadRecipientBrandingByTeamId } from '@graffiti/lib/server-only/branding/load-recipient-branding';
import { getDocumentAndSenderByToken } from '@graffiti/lib/server-only/document/get-document-by-token';
import { viewedDocument } from '@graffiti/lib/server-only/document/viewed-document';
import { getEnvelopeForRecipientSigning } from '@graffiti/lib/server-only/envelope/get-envelope-for-recipient-signing';
import { getEnvelopeRequiredAccessData } from '@graffiti/lib/server-only/envelope/get-envelope-required-access-data';
import { getCompletedFieldsForToken } from '@graffiti/lib/server-only/field/get-completed-fields-for-token';
import { getFieldsForToken } from '@graffiti/lib/server-only/field/get-fields-for-token';
import { getIsRecipientsTurnToSign } from '@graffiti/lib/server-only/recipient/get-is-recipient-turn';
import { getNextPendingRecipient } from '@graffiti/lib/server-only/recipient/get-next-pending-recipient';
import { getRecipientByToken } from '@graffiti/lib/server-only/recipient/get-recipient-by-token';
import { getRecipientSignatures } from '@graffiti/lib/server-only/recipient/get-recipient-signatures';
import { getRecipientsForAssistant } from '@graffiti/lib/server-only/recipient/get-recipients-for-assistant';
import { getTeamSettings } from '@graffiti/lib/server-only/team/get-team-settings';
import { assertSenderNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import { getUserByEmail } from '@graffiti/lib/server-only/user/get-user-by-email';
import { DocumentAccessAuth } from '@graffiti/lib/types/document-auth';
import { isTspEnvelope } from '@graffiti/lib/types/signature-level';
import { extractDocumentAuthMethods } from '@graffiti/lib/utils/document-auth';
import { isRecipientExpired } from '@graffiti/lib/utils/recipients';
import { eq } from 'drizzle-orm';
import { match } from 'ts-pattern';
import { defineHandler } from 'void';
import type { InferProps } from 'void';
import { toHref } from '~/client/href';

import { getRequestInfo } from '../../../../src/server/request-state';
import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

type PageContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

const handleV1Loader = async (c: PageContext, token: string) => {
  const { requestMetadata } = getRequestInfo();

  const user = getOptionalSessionState()?.user;

  const [document, recipient, fields, completedFields] = await Promise.all([
    getDocumentAndSenderByToken({
      token,
      userId: user?.id,
      requireAccessAuth: false,
    }).catch(() => null),
    getRecipientByToken({ token }).catch(() => null),
    getFieldsForToken({ token }),
    getCompletedFieldsForToken({ token }),
  ]);

  if (!document || !document.documentData || !recipient || document.status === DocumentStatus.DRAFT) {
    return c.notFound();
  }

  const recipientWithFields = { ...recipient, fields };

  const isRecipientsTurn = await getIsRecipientsTurnToSign({ token });

  if (!isRecipientsTurn) {
    return c.redirect(`/sign/${token}/waiting`);
  }

  const allRecipients =
    recipient.role === RecipientRole.ASSISTANT
      ? await getRecipientsForAssistant({
          token,
        })
      : [recipient];

  // Dictation eligibility must be decided here, over the FULL recipient list
  // — the same computation the completion route enforces. `allRecipients` is
  // role-scoped (assistants only see strictly later steps, not their own
  // group peers), so deriving it client-side from that list would offer
  // dictation the server then silently ignores.
  const nextPendingRecipient =
    document.documentMeta?.signingOrder === DocumentSigningOrder.SEQUENTIAL
      ? await getNextPendingRecipient({
          envelopeId: document.envelopeId,
          currentRecipientId: recipient.id,
        })
      : null;

  // Only the identity is needed client-side (dictation flag + prefill).
  const nextRecipient = nextPendingRecipient
    ? { name: nextPendingRecipient.name, email: nextPendingRecipient.email }
    : null;

  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: document.authOptions,
    recipientAuth: recipient.authOptions,
  });

  const isAccessAuthValid = derivedRecipientAccessAuth.every((accesssAuth) =>
    match(accesssAuth)
      .with(DocumentAccessAuth.ACCOUNT, () => user && user.email === recipient.email)
      .with(DocumentAccessAuth.TWO_FACTOR_AUTH, DocumentAccessAuth.EXTERNAL_TWO_FACTOR_AUTH, () => true) // Allow without account requirement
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

  await viewedDocument({
    token,
    requestMetadata,
    recipientAccessAuth: derivedRecipientAccessAuth,
  }).catch(() => null);

  const { documentMeta } = document;

  if (recipient.signingStatus === SigningStatus.REJECTED) {
    return c.redirect(`/sign/${token}/rejected`);
  }

  if (isRecipientExpired(recipient)) {
    return c.redirect(`/sign/${token}/expired`);
  }

  if (document.status === DocumentStatus.COMPLETED || recipient.signingStatus === SigningStatus.SIGNED) {
    return c.redirect(toHref(documentMeta?.redirectUrl || `/sign/${token}/complete`));
  }

  const [recipientSignatures, settings] = await Promise.all([
    getRecipientSignatures({ recipientId: recipient.id }),
    getTeamSettings({ teamId: document.teamId }),
  ]);

  const [recipientSignature] = recipientSignatures;

  return {
    isDocumentAccessValid: true,
    document,
    fields,
    recipient,
    recipientWithFields,
    allRecipients,
    nextRecipient,
    completedFields,
    recipientSignature,
    isRecipientsTurn,
    includeSenderDetails: settings.includeSenderDetails,
    branding: {
      brandingEnabled: settings.brandingEnabled,
      brandingLogo: settings.brandingLogo,
    },
  } as const;
};

const handleV2Loader = async (c: PageContext, token: string) => {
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

  const { envelope, recipient, isCompleted, isRejected, isExpired, isRecipientsTurn } = envelopeForSigning;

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
      .with(DocumentAccessAuth.TWO_FACTOR_AUTH, DocumentAccessAuth.EXTERNAL_TWO_FACTOR_AUTH, () => true) // Allow without account requirement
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
      c.header('Set-Cookie', expiredCscBlockingErrorCookieHeader(), { append: true });

      return {
        isDocumentAccessValid: true,
        envelopeForSigning,
        csc: { state: 'blocked', code: blockingError.code } as const,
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
          csc: { state: 'signing-in-progress', sessionId: sadSessionId } as const,
        } as const;
      }
    }

    const serviceSessionToken = await readCscServiceSessionFromRequest(c.req.raw);

    if (serviceSessionToken !== token) {
      return c.redirect(`/api/csc/oauth/authorize?scope=service&token=${encodeURIComponent(token)}`);
    }
  }

  return {
    isDocumentAccessValid: true,
    envelopeForSigning,
  } as const;
};

export const loader = defineHandler(async (c) => {
  const token = c.req.param('token');

  if (!token) {
    return c.notFound();
  }

  // Not efficient but works for now until we remove v1.
  const foundRecipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    columns: {},
    with: {
      envelope: {
        columns: {
          internalVersion: true,
          teamId: true,
          userId: true,
        },
      },
    },
  });

  if (!foundRecipient) {
    return c.notFound();
  }

  // Resolved here rather than via the token fetchers so branding is never loaded for a disabled sender.
  try {
    await assertSenderNotDisabled({ userId: foundRecipient.envelope.userId });
  } catch (error) {
    if (AppError.parseError(error).code === AppErrorCode.SENDER_DISABLED) {
      return {
        isSenderDisabled: true,
      } as const;
    }

    throw error;
  }

  const branding = await loadRecipientBrandingByTeamId({
    teamId: foundRecipient.envelope.teamId,
  });

  if (foundRecipient.envelope.internalVersion === 2) {
    const payloadV2 = await handleV2Loader(c, token);

    if (payloadV2 instanceof Response) {
      return payloadV2;
    }

    return {
      isSenderDisabled: false,
      version: 2,
      payload: payloadV2,
      branding,
    } as const;
  }

  const payloadV1 = await handleV1Loader(c, token);

  if (payloadV1 instanceof Response) {
    return payloadV1;
  }

  return {
    isSenderDisabled: false,
    version: 1,
    payload: payloadV1,
    branding,
  } as const;
});
