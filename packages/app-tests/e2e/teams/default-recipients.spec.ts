import * as fs from 'node:fs';
import * as path from 'node:path';
import { EnvelopeType, RecipientRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { seedTeam } from '@graffiti/db/seed/teams';
import type { TCreateEnvelopePayload } from '@graffiti/lib/types/envelope/create-envelope';
import { expect, test } from '../fixtures/test';

import { envelopes, organisationMembers, teamGlobalSettings, teams } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq, ne } from 'drizzle-orm';
import { apiReadUpload, apiSignInAs, apiTeamId } from '../fixtures/api-seeds';
import { apiSignin } from '../fixtures/authentication';

test.describe.configure({ mode: 'parallel' });

/**
 * Helper function to set default recipients for a team
 */
const setTeamDefaultRecipients = async (
  teamId: number,
  defaultRecipients: Array<{ email: string; name: string; role: RecipientRole }>,
) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      columns: {
        teamGlobalSettingsId: true,
      },
    }),
    'Team not found',
  );

  await db
    .update(teamGlobalSettings)
    .set({
      defaultRecipients,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
};

test.describe('Default Recipients', () => {
  test('[DEFAULT_RECIPIENTS]: default recipients are added to documents created via UI', async ({ page }) => {
    const { team, owner } = await seedTeam({
      createTeamMembers: 2,
    });

    // Get a team member to set as default recipient
    const teamMembers = await db.query.organisationMembers.findMany({
      where: and(eq(organisationMembers.organisationId, team.organisationId), ne(organisationMembers.userId, owner.id)),
      with: {
        user: true,
      },
    });

    const defaultRecipientUser = teamMembers[0].user;

    // Set up default recipients for the team
    await setTeamDefaultRecipients(team.id, [
      {
        email: defaultRecipientUser.email,
        name: defaultRecipientUser.name || defaultRecipientUser.email,
        role: RecipientRole.CC,
      },
    ]);

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Upload document via UI - this triggers document creation with default recipients
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .locator('input[type=file]')
        .nth(1)
        .evaluate((e) => {
          if (e instanceof HTMLInputElement) {
            e.click();
          }
        }),
    ]);

    await fileChooser.setFiles(path.join(__dirname, '../../../../assets/example.pdf'));

    // Wait to be redirected to the edit page (v2 envelope editor)
    await page.waitForURL(new RegExp(`/t/${team.url}/documents/envelope_.*`));

    // Extract document ID from URL
    const urlParts = page.url().split('/');
    const documentId = urlParts.find((part) => part.startsWith('envelope_'));

    if (!documentId) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope id not found in URL' });
    }

    // Wait for the Recipients card to be visible (v2 envelope editor)
    await expect(page.getByRole('heading', { name: 'Recipients' })).toBeVisible();

    await expect(page.getByTestId('signer-email-input').first()).not.toBeEmpty();

    await page.getByRole('button', { name: 'Add Signer' }).click();

    // Add a regular signer using the v2 editor
    await page.getByTestId('signer-email-input').first().fill('regular-signer@graffiti.test');
    await page
      .getByPlaceholder(/Recipient/)
      .first()
      .fill('Regular Signer');

    // Verify that default recipient is present in the database
    await expect(async () => {
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, documentId),
          with: {
            recipients: true,
          },
        }),
        'Envelope not found',
      );

      // Should have 2 recipients: the regular signer + the default recipient
      expect(envelope.recipients.length).toBe(2);

      const defaultRecipient = envelope.recipients.find(
        (r) => r.email.toLowerCase() === defaultRecipientUser.email.toLowerCase(),
      );
      expect(defaultRecipient).toBeDefined();
      expect(defaultRecipient?.role).toBe(RecipientRole.CC);

      const regularSigner = envelope.recipients.find((r) => r.email === 'regular-signer@graffiti.test');
      expect(regularSigner).toBeDefined();
    }).toPass();
  });

  // TODO: Are we intending to allow default recipients to be removed from a document?
  test.skip('[DEFAULT_RECIPIENTS]: default recipients cannot be removed from a document', async ({ page }) => {
    const { team, owner } = await seedTeam({
      createTeamMembers: 2,
    });

    // Get a team member to set as default recipient
    const teamMembers = await db.query.organisationMembers.findMany({
      where: and(eq(organisationMembers.organisationId, team.organisationId), ne(organisationMembers.userId, owner.id)),
      with: {
        user: true,
      },
    });

    const defaultRecipientUser = teamMembers[0].user;

    // Set up default recipients for the team
    await setTeamDefaultRecipients(team.id, [
      {
        email: defaultRecipientUser.email,
        name: defaultRecipientUser.name || defaultRecipientUser.email,
        role: RecipientRole.CC,
      },
    ]);

    await apiSignin({
      page,
      email: owner.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Upload document via UI - this triggers document creation with default recipients
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .locator('input[type=file]')
        .nth(1)
        .evaluate((e) => {
          if (e instanceof HTMLInputElement) {
            e.click();
          }
        }),
    ]);

    await fileChooser.setFiles(path.join(__dirname, '../../../../assets/example.pdf'));

    // Wait to be redirected to the edit page (v2 envelope editor)
    await page.waitForURL(new RegExp(`/t/${team.url}/documents/envelope_.*`));

    // Extract document ID from URL
    const urlParts = page.url().split('/');
    const documentId = urlParts.find((part) => part.startsWith('envelope_'));

    if (!documentId) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope id not found in URL' });
    }

    // Replace the default recipient with a regular signer
    await page.getByTestId('signer-email-input').first().fill('regular-signer@graffiti.test');
    await page
      .getByPlaceholder(/Recipient/)
      .first()
      .fill('Regular Signer');

    // Wait for recipients to be saved
    await expect(async () => {
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, documentId),
          with: {
            recipients: true,
          },
        }),
        'Envelope not found',
      );

      expect(envelope.recipients.length).toBe(2);
    }).toPass();

    // Verify that the default recipient's remove button is disabled
    // In the v2 editor, default recipients should have a disabled remove button
    // Find the fieldset containing the default recipient's email and check if its remove button is disabled
    const defaultRecipientRow = page.locator('fieldset').filter({
      hasText: defaultRecipientUser.email,
    });

    // The default recipient row should exist and have a disabled remove button
    await expect(defaultRecipientRow).toHaveCount(1);
    const removeButton = defaultRecipientRow.getByTestId('remove-signer-button');
    await expect(removeButton).toBeDisabled();
  });

  test('[DEFAULT_RECIPIENTS]: documents created via API have default recipients', async ({ request }) => {
    const { team, owner } = await seedTeam({
      createTeamMembers: 2,
    });

    // Get a team member to set as default recipient
    const teamMembers = await db.query.organisationMembers.findMany({
      where: and(eq(organisationMembers.organisationId, team.organisationId), ne(organisationMembers.userId, owner.id)),
      with: {
        user: true,
      },
    });

    const defaultRecipientUser = teamMembers[0].user;

    // Set up default recipients for the team
    await setTeamDefaultRecipients(team.id, [
      {
        email: defaultRecipientUser.email,
        name: defaultRecipientUser.name || defaultRecipientUser.email,
        role: RecipientRole.CC,
      },
    ]);

    // Create API token
    const api = await apiSignInAs(owner, team);

    // Create envelope via API
    const payload: TCreateEnvelopePayload = {
      type: EnvelopeType.DOCUMENT,
      title: 'Test Document with Default Recipients',
      recipients: [
        {
          email: 'api-recipient@graffiti.test',
          name: 'API Recipient',
          role: RecipientRole.SIGNER,
        },
      ],
    };

    const formData = new FormData();

    formData.append('teamId', String(apiTeamId(api)));
    formData.append('payload', JSON.stringify(payload));

    const pdfData = fs.readFileSync(path.join(__dirname, '../../../../assets/example.pdf'));
    formData.append('files', new File([pdfData], 'test.pdf', { type: 'application/pdf' }));

    const res = await api.post('/api/files/envelope/create', {
      multipart: formData,
    });

    expect(res.ok()).toBeTruthy();
    expect(res.status()).toBe(200);

    const response = await apiReadUpload<{ id: string }>(res, 'envelope create');

    // Verify the envelope has both the API recipient and the default recipient
    const envelope = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, response.id),
        with: {
          recipients: true,
        },
      }),
      'Envelope not found',
    );

    expect(envelope.recipients.length).toBe(2);

    const apiRecipient = envelope.recipients.find((r) => r.email === 'api-recipient@graffiti.test');
    expect(apiRecipient).toBeDefined();
    expect(apiRecipient?.role).toBe(RecipientRole.SIGNER);

    const defaultRecipient = envelope.recipients.find(
      (r) => r.email.toLowerCase() === defaultRecipientUser.email.toLowerCase(),
    );
    expect(defaultRecipient).toBeDefined();
    expect(defaultRecipient?.role).toBe(RecipientRole.CC);
  });
});
