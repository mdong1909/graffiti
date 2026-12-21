import { DocumentSigningOrder, FieldType, RecipientRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { fields as fieldsTable, documentMetas } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import type { APIRequestContext } from '../fixtures/test';
import { expect, test } from '../fixtures/test';

import { trpcMutation } from '../fixtures/recipient-api';

/**
 * Assistant scoping must follow the same position model as signing (numbered
 * first, then unordered by id). Historically `signingOrder ?? 0` treated an
 * unordered assistant as FIRST, letting their token prefill every ordered
 * recipient's fields.
 */

const seedAssistantDocument = async (options: { assistantOrder: number | null; signerOrder: number | null }) => {
  const { user, team } = await seedUser();
  const { user: assistantUser } = await seedUser();
  const { user: signerUser } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [assistantUser, signerUser],
    recipientsCreateOptions: [
      { signingOrder: options.assistantOrder, role: RecipientRole.ASSISTANT },
      { signingOrder: options.signerOrder, role: RecipientRole.SIGNER },
    ],
    fields: [FieldType.TEXT],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  // The seed returns recipients ordered by signingOrder (nulls last), so
  // positional destructuring would swap roles — select by role instead.
  const assistant = recipients.find((recipient) => recipient.role === RecipientRole.ASSISTANT);
  const signer = recipients.find((recipient) => recipient.role === RecipientRole.SIGNER);

  if (!assistant || !signer) {
    throw new Error('Seeded recipients not found');
  }

  const signerTextField = signer.fields.find((field) => field.type === FieldType.TEXT);

  if (!signerTextField) {
    throw new Error('Seeded text field not found');
  }

  return { assistant, signer, signerTextField };
};

const signField = async (request: APIRequestContext, input: { token: string; fieldId: number }) => {
  return await trpcMutation(request, 'envelope.field.sign', {
    token: input.token,
    fieldId: input.fieldId,
    fieldValue: {
      type: FieldType.TEXT,
      value: 'TEXT',
    },
  });
};

test('[ASSISTANT_NULL_ORDER]: an ordered assistant can assist a null-order (tail-step) recipient', async ({
  request,
}) => {
  const { assistant, signerTextField } = await seedAssistantDocument({
    assistantOrder: 1,
    signerOrder: null,
  });

  const response = await signField(request, { token: assistant.token, fieldId: signerTextField.id });

  expect(response.ok()).toBeTruthy();

  const fieldAfter = assertFound(
    await db.query.fields.findFirst({
      where: eq(fieldsTable.id, signerTextField.id),
    }),
    'field',
  );

  expect(fieldAfter.inserted).toBe(true);
});

test('[ASSISTANT_NULL_ORDER]: a null-order assistant cannot assist an ordered recipient', async ({ request }) => {
  const { assistant, signerTextField } = await seedAssistantDocument({
    assistantOrder: null,
    signerOrder: 1,
  });

  const response = await signField(request, { token: assistant.token, fieldId: signerTextField.id });

  expect(response.ok()).toBeFalsy();

  const fieldAfter = assertFound(
    await db.query.fields.findFirst({
      where: eq(fieldsTable.id, signerTextField.id),
    }),
    'field',
  );

  expect(fieldAfter.inserted).toBe(false);
});

test('[ASSISTANT_NULL_ORDER]: a null-order assistant can assist a null-order recipient created after them', async ({
  request,
}) => {
  const { assistant, signerTextField } = await seedAssistantDocument({
    assistantOrder: null,
    signerOrder: null,
  });

  const response = await signField(request, { token: assistant.token, fieldId: signerTextField.id });

  expect(response.ok()).toBeTruthy();

  const fieldAfter = assertFound(
    await db.query.fields.findFirst({
      where: eq(fieldsTable.id, signerTextField.id),
    }),
    'field',
  );

  expect(fieldAfter.inserted).toBe(true);
});

test('[ASSISTANT_NULL_ORDER]: a null-order recipient cannot be assisted by a null-order assistant created after them', async ({
  request,
}) => {
  const { user, team } = await seedUser();
  const { user: signerUser } = await seedUser();
  const { user: assistantUser } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [signerUser, assistantUser],
    recipientsCreateOptions: [
      { signingOrder: null, role: RecipientRole.SIGNER },
      { signingOrder: null, role: RecipientRole.ASSISTANT },
    ],
    fields: [FieldType.TEXT],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const assistant = recipients.find((recipient) => recipient.role === RecipientRole.ASSISTANT);
  const signerTextField = recipients
    .find((recipient) => recipient.role === RecipientRole.SIGNER)
    ?.fields.find((field) => field.type === FieldType.TEXT);

  if (!assistant || !signerTextField) {
    throw new Error('Seeded recipients not found');
  }

  const response = await signField(request, { token: assistant.token, fieldId: signerTextField.id });

  expect(response.ok()).toBeFalsy();
});
