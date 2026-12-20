import { DocumentSigningOrder, SendStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { recipients, backgroundJobs, documentMetas } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { completeDocumentWithToken } from '@graffiti/lib/server-only/document/complete-document-with-token';
import { getIsRecipientsTurnToSign } from '@graffiti/lib/server-only/recipient/get-is-recipient-turn';
import { expect, test } from '@playwright/test';
import { and, eq, sql } from 'drizzle-orm';

/**
 * Sequential documents created before automatic numbering hold recipients
 * with a NULL `signingOrder`, processed one at a time in id order.
 */

const expectSigningRequestJobCount = async (recipientId: number, expected: number) => {
  const jobs = await db
    .select()
    .from(backgroundJobs)
    .where(
      and(
        eq(backgroundJobs.jobId, 'send.signing.requested.email'),
        sql`${backgroundJobs.payload} -> 'recipientId' = ${JSON.stringify(recipientId)}::jsonb`,
      ),
    );

  expect(jobs.length).toBe(expected);
};

// The signing email job marks the recipient as sent once it has run on the app server.
const expectRecipientToBeSent = async (recipientId: number) => {
  await expect
    .poll(
      async () => {
        const recipient = assertFound(
          await db.query.recipients.findFirst({
            where: eq(recipients.id, recipientId),
          }),
          'recipient',
        );

        return {
          sendStatus: recipient.sendStatus,
          hasSentAt: recipient.sentAt !== null,
        };
      },
      { timeout: 15_000 },
    )
    .toEqual({
      sendStatus: SendStatus.SENT,
      hasSentAt: true,
    });
};

const seedLegacySequentialDocument = async (options: {
  signingOrders: Array<number | null>;
  signatureLevel?: string;
}) => {
  const { user, team } = await seedUser();
  const signers = await Promise.all(options.signingOrders.map(async () => (await seedUser()).user));

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: signers,
    recipientsCreateOptions: options.signingOrders.map((signingOrder, index) => ({
      signingOrder,
      sendStatus: index === 0 ? SendStatus.SENT : SendStatus.NOT_SENT,
    })),
    fields: [],
    updateDocumentOptions: {
      signatureLevel: options.signatureLevel,
    },
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const byId = [...recipients].sort((a, b) => a.id - b.id);

  return { first: byId[0], second: byId[1], third: byId[2] };
};

test('[LEGACY_UNORDERED]: unordered recipients take turns by id and are invited one at a time', async () => {
  const { first, second, third } = await seedLegacySequentialDocument({ signingOrders: [null, null, null] });

  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(false);
  expect(await getIsRecipientsTurnToSign({ token: third.token })).toBe(false);

  await completeDocumentWithToken({
    token: first.token,
    id: { type: 'envelopeId', id: first.envelopeId },
  });

  await expectSigningRequestJobCount(second.id, 1);
  await expectRecipientToBeSent(second.id);

  const thirdAfter = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, third.id),
    }),
    'recipient',
  );

  expect(thirdAfter.sendStatus).toBe(SendStatus.NOT_SENT);
  await expectSigningRequestJobCount(third.id, 0);

  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: third.token })).toBe(false);
});

test('[LEGACY_UNORDERED]: numbered recipients sign before unordered ones', async () => {
  const { first, second, third } = await seedLegacySequentialDocument({ signingOrders: [null, null, 1] });

  expect(await getIsRecipientsTurnToSign({ token: third.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(false);

  await completeDocumentWithToken({
    token: third.token,
    id: { type: 'envelopeId', id: third.envelopeId },
  });

  await expectSigningRequestJobCount(first.id, 1);
  await expectSigningRequestJobCount(second.id, 0);

  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(false);
});

test('[LEGACY_UNORDERED]: an AES envelope sequences a legacy duplicate order one recipient at a time', async () => {
  const { first, second } = await seedLegacySequentialDocument({
    signingOrders: [1, 1],
    signatureLevel: 'AES',
  });

  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(false);

  await expect(
    completeDocumentWithToken({
      token: second.token,
      id: { type: 'envelopeId', id: second.envelopeId },
    }),
  ).rejects.toThrow();

  await completeDocumentWithToken({
    token: first.token,
    id: { type: 'envelopeId', id: first.envelopeId },
  });

  await expectSigningRequestJobCount(second.id, 1);
  await expectRecipientToBeSent(second.id);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(true);
});
