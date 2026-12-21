import { SigningStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { documentMetas, recipients } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppErrorCode } from '@graffiti/lib/errors/app-error';
import { mapSecondaryIdToDocumentId } from '@graffiti/lib/utils/envelope';
import { eq } from 'drizzle-orm';
import { expect, test } from '../../../fixtures/test';

import { apiSeedPendingDocument } from '../../../fixtures/api-seeds';
import { WEBAPP_ORIGIN_HEADERS } from '../../../fixtures/authentication';

test('a recipient can reject a document only when its current settings allow rejection', async ({ request }) => {
  const { envelope, distributeResult } = await apiSeedPendingDocument({
    meta: {
      allowDocumentRejection: false,
    },
  });
  const [recipient] = distributeResult.recipients;
  const reason = 'Incorrect payment terms';

  const rejectDocument = () =>
    request.post('/api/trpc/recipient.rejectDocumentWithToken', {
      headers: WEBAPP_ORIGIN_HEADERS,
      data: {
        json: {
          token: recipient.token,
          documentId: mapSecondaryIdToDocumentId(envelope.secondaryId),
          reason,
        },
      },
    });

  const getRecipient = async () =>
    assertFound(
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
        columns: {
          signingStatus: true,
          rejectionReason: true,
        },
      }),
      'recipient',
    );

  const denied = await rejectDocument();
  expect(denied.status()).toBe(400);
  expect((await denied.json()).error.json.data.code).toBe(AppErrorCode.INVALID_REQUEST);
  expect(await getRecipient()).toMatchObject({
    signingStatus: SigningStatus.NOT_SIGNED,
    rejectionReason: null,
  });

  await db
    .update(documentMetas)
    .set({
      allowDocumentRejection: true,
    })
    .where(eq(documentMetas.id, envelope.documentMeta.id));

  const allowed = await rejectDocument();
  expect(allowed.status()).toBe(200);
  expect(await getRecipient()).toMatchObject({
    signingStatus: SigningStatus.REJECTED,
    rejectionReason: reason,
  });
});
