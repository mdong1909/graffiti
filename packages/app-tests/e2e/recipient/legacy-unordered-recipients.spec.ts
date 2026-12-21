import { DocumentSigningOrder, SendStatus, SigningStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { recipients, documentMetas } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { expectDevInboxMessageCount } from '../fixtures/dev-inbox';
import { expect, test } from '../fixtures/test';
import { completeAsRecipient, newAnonymousApi } from '../fixtures/trpc';

/**
 * Sequential documents created before automatic numbering hold recipients
 * with a NULL `signingOrder`, processed one at a time in id order.
 */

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

// The signing page sends a recipient whose turn hasn't come to the waiting page.
const getIsRecipientsTurnToSign = async ({ token }: { token: string }) => {
  const api = await newAnonymousApi();

  const response = await api.get(`/sign/${token}`, {
    maxRedirects: 0,
  });

  await api.dispose();

  return !response.headers().location?.endsWith('/waiting');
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

  await completeAsRecipient({ token: first.token, envelopeId: first.envelopeId });

  await expectDevInboxMessageCount(second.email, 1);
  await expectRecipientToBeSent(second.id);

  const thirdAfter = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, third.id),
    }),
    'recipient',
  );

  expect(thirdAfter.sendStatus).toBe(SendStatus.NOT_SENT);
  await expectDevInboxMessageCount(third.email, 0);

  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: third.token })).toBe(false);
});

test('[LEGACY_UNORDERED]: numbered recipients sign before unordered ones', async () => {
  const { first, second, third } = await seedLegacySequentialDocument({ signingOrders: [null, null, 1] });

  expect(await getIsRecipientsTurnToSign({ token: third.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(false);

  await completeAsRecipient({ token: third.token, envelopeId: third.envelopeId });

  await expectDevInboxMessageCount(first.email, 1);
  await expectDevInboxMessageCount(second.email, 0);

  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(false);
});

// The completion route hands AES recipients to the credential-scope OAuth flow, so the signature is
// recorded directly and the signing page's turn check is what is observed.
test('[LEGACY_UNORDERED]: an AES envelope sequences a legacy duplicate order one recipient at a time', async () => {
  const { first, second } = await seedLegacySequentialDocument({
    signingOrders: [1, 1],
    signatureLevel: 'AES',
  });

  expect(await getIsRecipientsTurnToSign({ token: first.token })).toBe(true);
  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(false);

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
    })
    .where(eq(recipients.id, first.id));

  expect(await getIsRecipientsTurnToSign({ token: second.token })).toBe(true);
});
