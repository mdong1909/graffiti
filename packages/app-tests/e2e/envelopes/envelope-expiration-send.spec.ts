import fs from 'node:fs';
import path from 'node:path';
import { EnvelopeType, RecipientRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { organisationGlobalSettings, recipients } from '@graffiti/db/schema';
import { seedPendingDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import type { TCreateEnvelopePayload } from '@graffiti/lib/types/envelope/create-envelope';
import { eq } from 'drizzle-orm';
import { expect, test } from '../fixtures/test';

import { apiDistributeEnvelopeRaw, apiReadUpload, apiSignInAs, apiTeamId } from '../fixtures/api-seeds';
import { apiSignin } from '../fixtures/authentication';
import { openDropdownMenu } from '../fixtures/generic';

const examplePdf = fs.readFileSync(path.join(__dirname, '../../../../assets/example.pdf'));

test.describe.configure({ mode: 'parallel' });

test('[ENVELOPE_EXPIRATION]: sending document sets expiresAt on recipients', async ({ request }) => {
  const { user, team } = await seedUser();

  const api = await apiSignInAs(user, team);

  const createPayload: TCreateEnvelopePayload = {
    type: EnvelopeType.DOCUMENT,
    title: '[TEST] Expiration Send Test',
    recipients: [
      {
        email: 'signer-expiry@test.graffiti.test',
        name: 'Signer Expiry',
        role: RecipientRole.SIGNER,
        fields: [
          {
            type: 'SIGNATURE',
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 10,
            height: 5,
            fieldMeta: { type: 'signature' },
          },
        ],
      },
    ],
  };

  const formData = new FormData();

  formData.append('teamId', String(apiTeamId(api)));
  formData.append('payload', JSON.stringify(createPayload));
  formData.append('files', new File([examplePdf], 'example.pdf', { type: 'application/pdf' }));

  const createRes = await api.post('/api/files/envelope/create', {
    multipart: formData,
  });

  expect(createRes.ok()).toBeTruthy();

  const { id: envelopeId } = await apiReadUpload<{ id: string }>(createRes, 'envelope create');

  const distributeRes = await apiDistributeEnvelopeRaw(api, envelopeId);

  expect(distributeRes.ok, JSON.stringify(distributeRes)).toBeTruthy();

  // Check that recipients now have expiresAt set.
  const dbRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
  });

  expect(dbRecipients.length).toBe(1);
  expect(dbRecipients[0].expiresAt).not.toBeNull();

  // The default expiration period is 3 months. Verify it's roughly correct.
  const expiresAt = dbRecipients[0].expiresAt!;
  const now = new Date();
  const diffMs = expiresAt.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  // 3 months is roughly 89-92 days. Allow a generous range.
  expect(diffDays).toBeGreaterThan(80);
  expect(diffDays).toBeLessThan(100);
});

test('[ENVELOPE_EXPIRATION]: sending document with custom org expiration period', async ({ request }) => {
  const { user, organisation, team } = await seedUser();

  // Set org expiration to 7 days.
  await db
    .update(organisationGlobalSettings)
    .set({
      envelopeExpirationPeriod: { unit: 'day', amount: 7 },
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));

  const api = await apiSignInAs(user, team);

  const createPayload: TCreateEnvelopePayload = {
    type: EnvelopeType.DOCUMENT,
    title: '[TEST] Custom Expiration Send Test',
    recipients: [
      {
        email: 'signer-custom@test.graffiti.test',
        name: 'Signer Custom',
        role: RecipientRole.SIGNER,
        fields: [
          {
            type: 'SIGNATURE',
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 10,
            height: 5,
            fieldMeta: { type: 'signature' },
          },
        ],
      },
    ],
  };

  const formData = new FormData();

  formData.append('teamId', String(apiTeamId(api)));
  formData.append('payload', JSON.stringify(createPayload));
  formData.append('files', new File([examplePdf], 'example.pdf', { type: 'application/pdf' }));

  const createRes = await api.post('/api/files/envelope/create', {
    multipart: formData,
  });

  expect(createRes.ok()).toBeTruthy();

  const { id: envelopeId } = await apiReadUpload<{ id: string }>(createRes, 'envelope create');

  const distributeRes = await apiDistributeEnvelopeRaw(api, envelopeId);

  expect(distributeRes.ok, JSON.stringify(distributeRes)).toBeTruthy();

  const dbRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
  });

  expect(dbRecipients.length).toBe(1);
  expect(dbRecipients[0].expiresAt).not.toBeNull();

  // 7 days expiration.
  const expiresAt = dbRecipients[0].expiresAt!;
  const now = new Date();
  const diffMs = expiresAt.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  expect(diffDays).toBeGreaterThan(6);
  expect(diffDays).toBeLessThan(8);
});

test('[ENVELOPE_EXPIRATION]: sending document with expiration disabled', async ({ request }) => {
  const { user, organisation, team } = await seedUser();

  // Disable expiration at org level.
  await db
    .update(organisationGlobalSettings)
    .set({
      envelopeExpirationPeriod: { disabled: true },
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));

  const api = await apiSignInAs(user, team);

  const createPayload: TCreateEnvelopePayload = {
    type: EnvelopeType.DOCUMENT,
    title: '[TEST] Disabled Expiration Send Test',
    recipients: [
      {
        email: 'signer-disabled@test.graffiti.test',
        name: 'Signer Disabled',
        role: RecipientRole.SIGNER,
        fields: [
          {
            type: 'SIGNATURE',
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 10,
            height: 5,
            fieldMeta: { type: 'signature' },
          },
        ],
      },
    ],
  };

  const formData = new FormData();

  formData.append('teamId', String(apiTeamId(api)));
  formData.append('payload', JSON.stringify(createPayload));
  formData.append('files', new File([examplePdf], 'example.pdf', { type: 'application/pdf' }));

  const createRes = await api.post('/api/files/envelope/create', {
    multipart: formData,
  });

  expect(createRes.ok()).toBeTruthy();

  const { id: envelopeId } = await apiReadUpload<{ id: string }>(createRes, 'envelope create');

  const distributeRes = await apiDistributeEnvelopeRaw(api, envelopeId);

  expect(distributeRes.ok, JSON.stringify(distributeRes)).toBeTruthy();

  const dbRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
  });

  expect(dbRecipients.length).toBe(1);
  expect(dbRecipients[0].expiresAt).toBeNull();
});

test('[ENVELOPE_EXPIRATION]: resending refreshes expiresAt', async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['resend-target@test.graffiti.test']);

  const recipient = document.recipients[0];

  // Set an initial expiresAt that's 1 day from now.
  const initialExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db
    .update(recipients)
    .set({
      expiresAt: initialExpiresAt,
    })
    .where(eq(recipients.id, recipient.id));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents?status=PENDING`,
  });

  // Open the document action menu and click Resend.
  const actionBtn = page.getByTestId('document-table-action-btn').first();
  await expect(actionBtn).toBeAttached();
  await openDropdownMenu(page, actionBtn);
  await expect(page.getByRole('menuitem', { name: 'Resend' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Resend' }).click();

  // Select the recipient and send.
  await page.getByLabel('test.graffiti.test').first().click();
  await page.getByRole('button', { name: 'Send reminder' }).click();

  await expect(page.getByText('Document resent', { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  // Verify expiresAt was refreshed.
  await expect(async () => {
    const updatedRecipient = assertFound(
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
      }),
      'recipient',
    );

    expect(updatedRecipient.expiresAt).not.toBeNull();
    expect(updatedRecipient.expiresAt!.getTime()).toBeGreaterThan(initialExpiresAt.getTime());
  }).toPass({ timeout: 10_000 });
});
