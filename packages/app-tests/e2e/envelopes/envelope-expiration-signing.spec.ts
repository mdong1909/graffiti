import { FieldType } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopes, fields, recipients as recipientsTable } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { apiSeedPendingDocument } from '../fixtures/api-seeds';
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../fixtures/authentication';
import { signSignaturePad } from '../fixtures/signature';

test.describe.configure({ mode: 'parallel' });

test('[ENVELOPE_EXPIRATION]: expired recipient is redirected to expired page', async ({ page }) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    recipients: ['expired-recipient@test.documenso.com'],
    teamId: team.id,
  });

  const recipient = recipients[0];

  // Set expiresAt to the past so the recipient is expired.
  await db
    .update(recipientsTable)
    .set({
      expiresAt: new Date(Date.now() - 60_000),
    })
    .where(eq(recipientsTable.id, recipient.id));

  await page.goto(`/sign/${recipient.token}`);
  await page.waitForURL(`/sign/${recipient.token}/expired`);

  await expect(page.getByText('Signing Deadline Expired')).toBeVisible();
  await expect(page.getByText('The signing deadline for this document has passed')).toBeVisible();
});

test('[ENVELOPE_EXPIRATION]: non-expired recipient can access signing page', async ({ page }) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    recipients: ['active-recipient@test.documenso.com'],
    teamId: team.id,
  });

  const recipient = recipients[0];

  // Set expiresAt to 1 hour in the future.
  await db
    .update(recipientsTable)
    .set({
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    })
    .where(eq(recipientsTable.id, recipient.id));

  await page.goto(`/sign/${recipient.token}`);

  await expect(page.getByRole('heading', { name: 'Sign Document' })).toBeVisible();
});

test('[ENVELOPE_EXPIRATION]: recipient with null expiresAt can sign normally', async ({ page }) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    recipients: ['null-expiry@test.documenso.com'],
    teamId: team.id,
  });

  const recipient = recipients[0];

  // Verify expiresAt is null (default from seed).
  const dbRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipientsTable.id, recipient.id),
    }),
    'recipient',
  );

  expect(dbRecipient.expiresAt).toBeNull();

  await page.goto(`/sign/${recipient.token}`);

  await expect(page.getByRole('heading', { name: 'Sign Document' })).toBeVisible();
});

test('[ENVELOPE_EXPIRATION]: expired recipient cannot complete signing', async ({ page }) => {
  const { user, team } = await seedUser();

  // Use only a SIGNATURE field to simplify the signing flow.
  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    recipients: [user],
    teamId: team.id,
    fields: [FieldType.SIGNATURE],
  });

  const recipient = recipients[0];

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/sign/${recipient.token}`,
  });

  await expect(page.getByRole('heading', { name: 'Sign Document' })).toBeVisible();

  // Now expire the recipient while they're on the signing page.
  await db
    .update(recipientsTable)
    .set({
      expiresAt: new Date(Date.now() - 1000),
    })
    .where(eq(recipientsTable.id, recipient.id));

  // Set up signature.
  await signSignaturePad(page);

  // Click the signature field to attempt to insert it.
  // The server will reject because the recipient is now expired.
  const signatureField = recipient.fields.find((f) => f.type === FieldType.SIGNATURE);

  if (signatureField) {
    await page.locator(`#field-${signatureField.id}`).getByRole('button').click();
  }

  // The server should reject the signing attempt because the recipient has expired.
  // Verify the field was NOT inserted (stays data-inserted="false").
  if (signatureField) {
    await expect(async () => {
      const field = assertFound(
        await db.query.fields.findFirst({
          where: eq(fields.id, signatureField.id),
        }),
        'field',
      );

      expect(field.inserted).toBe(false);
    }).toPass({ timeout: 10_000 });
  }
});

const trpcMutation = async (request: APIRequestContext, procedure: string, input: Record<string, unknown>) => {
  return await request.post(`${NEXT_PUBLIC_WEBAPP_URL()}/api/trpc/${procedure}`, {
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
    data: JSON.stringify({ json: input }),
  });
};

/**
 * The signing page loader only redirects expired recipients, which a direct API call
 * bypasses. The tests above exercise the V1 signing path; this covers the V2 route
 * (`envelope.field.sign`), which must reject on the server regardless of the UI.
 */
test('[ENVELOPE_EXPIRATION]: expired recipient cannot sign a field via the V2 API', async ({ request }) => {
  const { envelope, distributeResult } = await apiSeedPendingDocument({
    title: '[TEST] Expired recipient V2 signing',
    recipients: [
      {
        email: `expired-v2-${Date.now()}@test.documenso.com`,
        name: 'Expired Signer',
        role: 'SIGNER',
        signingOrder: 1,
      },
    ],
    fieldsPerRecipient: [
      [
        { type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 5, height: 5 },
        { type: FieldType.TEXT, page: 1, positionX: 5, positionY: 15, width: 5, height: 5 },
      ],
    ],
  });

  const recipient = distributeResult.recipients[0];

  const seededEnvelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        fields: true,
      },
    }),
    'envelope',
  );

  const textField = seededEnvelope.fields.find((field) => field.type === FieldType.TEXT);

  if (!textField) {
    throw new Error('TEXT field not found on the seeded envelope');
  }

  // Sanity check: the recipient can sign while the signing window is open.
  const beforeExpiry = await trpcMutation(request, 'envelope.field.sign', {
    token: recipient.token,
    fieldId: textField.id,
    fieldValue: { type: FieldType.TEXT, value: 'before' },
  });

  expect(beforeExpiry.ok()).toBeTruthy();

  await db
    .update(fields)
    .set({
      inserted: false,
      customText: '',
    })
    .where(eq(fields.id, textField.id));

  await db
    .update(recipientsTable)
    .set({
      expiresAt: new Date(Date.now() - 60_000),
    })
    .where(eq(recipientsTable.id, recipient.id));

  const afterExpiry = await trpcMutation(request, 'envelope.field.sign', {
    token: recipient.token,
    fieldId: textField.id,
    fieldValue: { type: FieldType.TEXT, value: 'after' },
  });

  expect(afterExpiry.ok()).toBeFalsy();

  const fieldAfter = assertFound(
    await db.query.fields.findFirst({
      where: eq(fields.id, textField.id),
    }),
    'field',
  );

  expect(fieldAfter.inserted).toBe(false);
  expect(fieldAfter.customText).toBe('');
});
