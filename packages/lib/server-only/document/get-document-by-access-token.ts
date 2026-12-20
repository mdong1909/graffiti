import { db } from '@graffiti/db';
import { DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { mapSecondaryIdToDocumentId } from '../../utils/envelope';

export type GetDocumentByAccessTokenOptions = {
  token: string;
};

export const getDocumentByAccessToken = async ({ token }: GetDocumentByAccessTokenOptions) => {
  if (!token) {
    throw new Error('Missing token');
  }

  const result = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      eq(envelopes.status, DocumentStatus.COMPLETED),
      eq(envelopes.qrToken, token),
    ),
    // Do not provide extra information that is not needed.
    columns: {
      id: true,
      secondaryId: true,
      internalVersion: true,
      title: true,
      completedAt: true,
    },
    with: {
      team: {
        columns: {
          url: true,
        },
      },
      envelopeItems: {
        columns: {
          id: true,
          title: true,
          order: true,
          documentDataId: true,
          envelopeId: true,
        },
        with: {
          documentData: {
            columns: {
              id: true,
              type: true,
              data: true,
              initialData: true,
            },
          },
        },
      },
    },
  });

  if (!result) {
    return null;
  }

  if (result.envelopeItems.length === 0) {
    throw new Error('Completed envelope has no items');
  }

  const recipientCount = await db.$count(recipients, eq(recipients.envelopeId, result.id));

  const firstDocumentData = result.envelopeItems[0].documentData;

  if (!firstDocumentData) {
    throw new Error('Missing document data');
  }

  return {
    id: mapSecondaryIdToDocumentId(result.secondaryId),
    internalVersion: result.internalVersion,
    title: result.title,
    completedAt: result.completedAt,
    envelopeItems: result.envelopeItems,
    recipientCount,
    documentTeamUrl: result.team.url,
  };
};
