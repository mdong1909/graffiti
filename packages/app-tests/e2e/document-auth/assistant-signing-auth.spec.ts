import { FieldType } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes, fields } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../fixtures/app-url';
import { expect, test } from '../fixtures/test';
import type { APIRequestContext } from '../fixtures/test';

import { apiSeedPendingDocument } from '../fixtures/api-seeds';
import { WEBAPP_ORIGIN_HEADERS } from '../fixtures/authentication';

const WEBAPP_BASE_URL = getAppUrl();

type SeededEnvelopes = {
  assistantToken: string;
  otherEnvelopeFieldId: string;
};

/**
 * Seeds two unrelated pending envelopes:
 * - Envelope A has an ASSISTANT (with a token) plus a SIGNER.
 * - Envelope B is owned by a different user and has a SIGNER with a TEXT field.
 *
 * Returns the assistant's token from envelope A and the TEXT field id from
 * envelope B so callers can exercise signing routes across envelopes.
 */
const seedTwoPendingEnvelopes = async (): Promise<SeededEnvelopes> => {
  const envelopeA = await apiSeedPendingDocument({
    title: '[TEST] Envelope A',
    recipients: [
      {
        email: `assistant-${Date.now()}@graffiti.test`,
        name: 'Assistant',
        role: 'ASSISTANT',
        signingOrder: 1,
      },
      {
        email: `signer-a-${Date.now()}@graffiti.test`,
        name: 'Signer A',
        role: 'SIGNER',
        signingOrder: 2,
      },
    ],
    fieldsPerRecipient: [
      [],
      // SIGNER needs a SIGNATURE field so distribution succeeds.
      [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 5, height: 5 }],
    ],
  });

  const assistant = envelopeA.distributeResult.recipients.find((r) => r.role === 'ASSISTANT');

  if (!assistant) {
    throw new Error('Assistant recipient not found in envelope A');
  }

  const envelopeB = await apiSeedPendingDocument({
    title: '[TEST] Envelope B',
    recipients: [
      {
        email: `signer-b-${Date.now()}@graffiti.test`,
        name: 'Signer B',
        role: 'SIGNER',
        signingOrder: 1,
      },
    ],
    // A TEXT field is used as the cross-envelope target. The V2 route has a
    // separate guard that blocks assistants from signing SIGNATURE fields,
    // which would mask whether the recipient lookup itself was scoped.
    fieldsPerRecipient: [
      [
        { type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 5, height: 5 },
        { type: FieldType.TEXT, page: 1, positionX: 5, positionY: 15, width: 5, height: 5 },
      ],
    ],
  });

  const otherEnvelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeB.envelope.id),
      with: {
        fields: true,
      },
    }),
    'envelope',
  );

  const textField = otherEnvelope.fields.find((f) => f.type === FieldType.TEXT);

  if (!textField) {
    throw new Error('TEXT field not found in envelope B');
  }

  return {
    assistantToken: assistant.token,
    otherEnvelopeFieldId: textField.id,
  };
};

const trpcMutation = async (request: APIRequestContext, procedure: string, input: Record<string, unknown>) => {
  return await request.post(`${WEBAPP_BASE_URL}/api/trpc/${procedure}`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
    data: JSON.stringify({ json: input }),
  });
};

test.describe('[ASSISTANT_SIGNING_AUTH]: cross-envelope field access', () => {
  test('envelope.field.sign rejects fieldId from another envelope', async ({ request }) => {
    const { assistantToken, otherEnvelopeFieldId } = await seedTwoPendingEnvelopes();

    const res = await trpcMutation(request, 'envelope.field.sign', {
      token: assistantToken,
      fieldId: otherEnvelopeFieldId,
      fieldValue: { type: FieldType.TEXT, value: 'TEXT' },
    });

    expect(res.ok()).toBeFalsy();

    const fieldAfter = assertFound(
      await db.query.fields.findFirst({
        where: eq(fields.id, otherEnvelopeFieldId),
      }),
      'field',
    );

    expect(fieldAfter.inserted).toBe(false);
    expect(fieldAfter.customText).toBe('');
  });
});
