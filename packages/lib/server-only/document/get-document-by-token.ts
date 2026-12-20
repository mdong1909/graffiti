import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { and, eq, inArray } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TDocumentAuthMethods } from '../../types/document-auth';
import { mapSecondaryIdToDocumentId } from '../../utils/envelope';
import { assertSenderNotDisabled } from '../user/assert-user-not-disabled';
import { isRecipientAuthorized } from './is-recipient-authorized';

export interface GetDocumentAndSenderByTokenOptions {
  token: string;
  userId?: number;
  accessAuth?: TDocumentAuthMethods;

  /**
   * Whether we enforce the access requirement.
   *
   * Defaults to true.
   */
  requireAccessAuth?: boolean;
}

export interface GetDocumentAndRecipientByTokenOptions {
  token: string;
  userId?: number;
  accessAuth?: TDocumentAuthMethods;

  /**
   * Whether we enforce the access requirement.
   *
   * Defaults to true.
   */
  requireAccessAuth?: boolean;
}
export type GetDocumentByTokenOptions = {
  token: string;
};

export const getDocumentByToken = async ({ token }: GetDocumentByTokenOptions) => {
  if (!token) {
    throw new Error('Missing token');
  }

  const result = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      inArray(
        envelopes.id,
        db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(eq(recipients.token, token)),
      ),
    ),
  });

  if (!result) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Document not found',
    });
  }

  return result;
};

export type DocumentAndSender = Awaited<ReturnType<typeof getDocumentAndSenderByToken>>;

export const getDocumentAndSenderByToken = async ({
  token,
  userId,
  accessAuth,
  requireAccessAuth = true,
}: GetDocumentAndSenderByTokenOptions) => {
  if (!token) {
    throw new Error('Missing token');
  }

  const result = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      inArray(
        envelopes.id,
        db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(eq(recipients.token, token)),
      ),
    ),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
      recipients: {
        where: eq(recipients.token, token),
      },
      envelopeItems: {
        columns: {
          id: true,
          title: true,
          order: true,
          envelopeId: true,
          documentDataId: true,
        },
        with: {
          documentData: true,
        },
      },
      team: {
        columns: {
          name: true,
          url: true,
        },
        with: {
          teamEmail: true,
          teamGlobalSettings: {
            columns: {
              brandingEnabled: true,
              brandingLogo: true,
            },
          },
        },
      },
    },
  });

  if (!result) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Document not found',
    });
  }

  const firstDocumentData = result.envelopeItems[0].documentData;

  if (!firstDocumentData) {
    throw new Error('Missing document data');
  }

  const recipient = result.recipients[0];

  // Sanity check, should not be possible.
  if (!recipient) {
    throw new Error('Missing recipient');
  }

  await assertSenderNotDisabled({ userId: result.userId });

  let documentAccessValid = true;

  if (requireAccessAuth) {
    documentAccessValid = await isRecipientAuthorized({
      type: 'ACCESS',
      documentAuthOptions: result.authOptions,
      recipient,
      userId,
      authOptions: accessAuth,
    });
  }

  if (!documentAccessValid) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Invalid access values',
    });
  }

  const legacyDocumentId = mapSecondaryIdToDocumentId(result.secondaryId);

  return {
    ...result,
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
    },
    documentData: firstDocumentData,
    id: legacyDocumentId,
    envelopeId: result.id,
  };
};
