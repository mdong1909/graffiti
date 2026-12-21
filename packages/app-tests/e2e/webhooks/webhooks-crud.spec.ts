import { WebhookCallStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { webhookCalls, webhooks } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { WEBHOOK_EVENT_TYPE } from '@graffiti/lib/types/webhook-event';
import { alphaid } from '@graffiti/lib/universal/id';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../fixtures/app-url';
import { expect, test } from '../fixtures/test';

import { apiSignin, apiSignout } from '../fixtures/authentication';
import { expectTextToBeVisible, openDropdownMenu } from '../fixtures/generic';
import { seedWebhook } from '../fixtures/webhook-receiver';

test('[WEBHOOKS]: create webhook', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  const webhookUrl = `https://example.com/webhook-${Date.now()}`;

  // Click Create Webhook button
  await page.getByRole('button', { name: 'Create Webhook' }).click();

  // Fill in the form
  await page.getByLabel('Webhook URL*').fill(webhookUrl);

  await page.getByLabel('Events').click();
  await page.waitForTimeout(200); // Wait for dropdown to open
  await page.getByText('document.created').click();

  // Click outside the events field to close the dropdown
  await page.getByText('The HTTPS URL for Graffiti to send webhook events to.').click();

  await page.getByRole('button', { name: 'Create' }).click();

  // The secret is generated and shown once, so the team cannot choose a weak one.
  await expect(page.getByRole('textbox', { name: 'Signing secret' })).toHaveValue(/^whsec_[A-Za-z0-9+/]{43}=$/);

  const shownSecret = await page.getByRole('textbox', { name: 'Signing secret' }).inputValue();

  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByText(webhookUrl)).toBeVisible();

  // Directly check database
  const dbWebhook = assertFound(
    await db.query.webhooks.findFirst({
      where: eq(webhooks.userId, user.id),
    }),
    'webhook',
  );

  expect(dbWebhook.events).toEqual([WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED]);
  expect(dbWebhook.secret).toBe(shownSecret);
  expect(dbWebhook.enabled).toBe(true);
});

test('[WEBHOOKS]: create webhook refuses an HTTP URL', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  await page.getByRole('button', { name: 'Create Webhook' }).click();
  await page.getByLabel('Webhook URL*').fill('http://example.com/webhook');
  await page.getByLabel('Events').click();
  await page.waitForTimeout(200);
  await page.getByText('document.created').click();
  await page.getByText('The HTTPS URL for Graffiti to send webhook events to.').click();
  await page.getByRole('button', { name: 'Create' }).click();

  await expectTextToBeVisible(page, 'The URL must use HTTPS.');

  expect(
    await db.query.webhooks.findMany({
      where: eq(webhooks.teamId, team.id),
    }),
  ).toEqual([]);
});

test('[WEBHOOKS]: view webhooks', async ({ page }) => {
  const { user, team } = await seedUser();

  const webhookUrl = `https://example.com/webhook-${Date.now()}`;

  // Create a webhook via seeding
  const webhook = await seedWebhook({
    webhookUrl,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED, WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
    userId: user.id,
    teamId: team.id,
    enabled: true,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  // Verify webhook is visible in the table
  await expect(page.getByText(webhookUrl)).toBeVisible();
  await expect(page.getByText('Enabled')).toBeVisible();
  await expect(page.getByText('2 Events')).toBeVisible();

  // Click on webhook to navigate to detail page
  await page.getByText(webhookUrl).click();

  // Verify detail page shows webhook information
  await page.waitForURL(`/t/${team.url}/settings/webhooks/${webhook.id}`);
  await expect(page.getByText(webhookUrl)).toBeVisible();
  await expect(page.getByText('Enabled')).toBeVisible();
});

test('[WEBHOOKS]: delete webhook', async ({ page }) => {
  const { user, team } = await seedUser();

  const webhookUrl = `https://example.com/webhook-${Date.now()}`;

  // Create a webhook via seeding
  await seedWebhook({
    webhookUrl,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED],
    userId: user.id,
    teamId: team.id,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  // Verify webhook is visible
  await expect(page.getByText(webhookUrl)).toBeVisible();

  // Find the row with the webhook and click the action dropdown
  const webhookRow = page.locator('tr', { hasText: webhookUrl });
  const actionBtn = webhookRow.getByTestId('webhook-table-action-btn');
  await openDropdownMenu(page, actionBtn);

  // Click Delete menu item
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Delete' }).click();

  // Fill in confirmation field
  const deleteMessage = `delete ${webhookUrl}`;
  // The label contains "Confirm by typing:" followed by the delete message
  await page.getByLabel(/Confirm by typing/).fill(deleteMessage);

  // Click delete button
  await page.getByRole('button', { name: 'Delete' }).click();

  // Wait for success toast
  await expectTextToBeVisible(page, 'Webhook deleted');
  await expectTextToBeVisible(page, 'The webhook has been successfully deleted.');

  // Verify webhook is removed from the list
  await expect(page.getByText(webhookUrl)).not.toBeVisible();
});

test('[WEBHOOKS]: update webhook', async ({ page }) => {
  const { user, team } = await seedUser();

  const originalWebhookUrl = `https://example.com/webhook-original-${Date.now()}`;
  const updatedWebhookUrl = `https://example.com/webhook-updated-${Date.now()}`;

  // Create a webhook via seeding with initial values
  const webhook = await seedWebhook({
    webhookUrl: originalWebhookUrl,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED, WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
    userId: user.id,
    teamId: team.id,
    enabled: true,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  // Verify webhook is visible with original values
  await expect(page.getByText(originalWebhookUrl)).toBeVisible();
  await expect(page.getByText('Enabled')).toBeVisible();
  await expect(page.getByText('2 Events')).toBeVisible();

  // Find the row with the webhook and click the action dropdown
  const webhookRow = page.locator('tr', { hasText: originalWebhookUrl });
  const actionBtn = webhookRow.getByTestId('webhook-table-action-btn');
  await openDropdownMenu(page, actionBtn);

  // Click Edit menu item
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  // Wait for dialog to open
  await page.waitForTimeout(200);

  // Change the webhook URL
  await page.getByLabel('Webhook URL').clear();
  await page.getByLabel('Webhook URL').fill(updatedWebhookUrl);

  // Disable the webhook (toggle the switch)
  const enabledSwitch = page.getByLabel('Enabled');
  const isChecked = await enabledSwitch.isChecked();
  if (isChecked) {
    await enabledSwitch.click();
  }

  // Change the events - remove one existing event and add a new one
  // The selected items are shown as badges with remove buttons
  // Remove one of the existing events (DOCUMENT_SENT) by clicking its remove button
  const removeButtons = page.locator('button[aria-label="Remove"]');
  const removeButtonCount = await removeButtons.count();

  // Remove the "DOCUMENT_SENT" event (this will remove one of the two)
  if (removeButtonCount > 0) {
    await removeButtons.nth(1).click();
    await page.waitForTimeout(200);
  }

  await page.getByLabel('Events').click();
  await page.waitForTimeout(200);

  // Select DOCUMENT_COMPLETED (this will be added to the remaining DOCUMENT_CREATED)
  await page.getByText('document.completed').click();
  await page.waitForTimeout(200);

  // Click outside to close the dropdown
  await page.getByText('The HTTPS URL for Graffiti to send webhook events to.').click();

  // Submit the form
  await page.getByRole('button', { name: 'Update' }).click();

  // Wait for success toast
  await expectTextToBeVisible(page, 'Webhook updated');
  await expectTextToBeVisible(page, 'The webhook has been updated successfully.');

  // Verify changes are reflected in the list
  // The old URL should be gone and new URL should be visible
  await expect(page.getByText(originalWebhookUrl)).not.toBeVisible();
  await expect(page.getByText(updatedWebhookUrl)).toBeVisible();
  // Verify webhook is disabled
  await expect(page.getByText('Disabled')).toBeVisible();
  // Verify event count is still 2 (one removed, one added - DOCUMENT_CREATED and DOCUMENT_COMPLETED)
  await expect(page.getByText('2 Events')).toBeVisible();

  // Check the database directly to verify
  const dbWebhook = await db.query.webhooks.findFirst({
    where: eq(webhooks.id, webhook.id),
  });

  expect(dbWebhook?.events).toEqual([WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED, WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED]);
  expect(dbWebhook?.enabled).toBe(false);
  expect(dbWebhook?.webhookUrl).toBe(updatedWebhookUrl);
  expect(dbWebhook?.secret).toBe(webhook.secret);
});

test('[WEBHOOKS]: cannot see unrelated webhooks', async ({ page }) => {
  // Create two separate users with teams
  const user1Data = await seedUser();
  const user2Data = await seedUser();

  const webhookUrl1 = `https://example.com/webhook-team1-${alphaid(12)}`;
  const webhookUrl2 = `https://example.com/webhook-team2-${alphaid(12)}`;

  // Create webhooks for both teams with DOCUMENT_CREATED event
  const webhook1 = await seedWebhook({
    webhookUrl: webhookUrl1,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED],
    userId: user1Data.user.id,
    teamId: user1Data.team.id,
    enabled: true,
  });

  const webhook2 = await seedWebhook({
    webhookUrl: webhookUrl2,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
    userId: user2Data.user.id,
    teamId: user2Data.team.id,
  });

  // Create a document on team1 to trigger the webhook
  const document = await seedBlankDocument(user1Data.user, user1Data.team.id, {
    createDocumentOptions: {
      title: 'Test Document for Webhook',
    },
  });

  // Create a webhook call for team1's webhook (simulating the webhook being triggered)
  // Since webhooks are triggered via jobs which may not run in tests, we create the call directly
  const [createdWebhookCall1] = await db
    .insert(webhookCalls)
    .values({
      webhookId: webhook1.id,
      url: webhookUrl1,
      eventType: WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED,
      eventId: 'evt_unrelated',
      status: WebhookCallStatus.SUCCESS,
      responseCode: 200,
      requestBody: {
        id: 'evt_unrelated',
        type: WEBHOOK_EVENT_TYPE.DOCUMENT_CREATED,
        timestamp: new Date().toISOString(),
        data: {
          envelopeId: document.id,
          title: document.title,
        },
      },
    })
    .returning();
  const webhookCall1 = assertFound(createdWebhookCall1, 'webhook call');

  // Sign in as user1
  await apiSignin({
    page,
    email: user1Data.user.email,
    redirectPath: `/t/${user1Data.team.url}/settings/webhooks`,
  });

  // Verify user1 can see their webhook
  await expect(page.getByText(webhookUrl1)).toBeVisible();
  // Verify user1 cannot see user2's webhook
  await expect(page.getByText(webhookUrl2)).not.toBeVisible();

  // Navigate to team1's webhook logs page
  await page.goto(`${getAppUrl()}/t/${user1Data.team.url}/settings/webhooks/${webhook1.id}`);

  // Verify user1 can see their webhook logs
  // The webhook call should be visible in the table
  await expect(page.getByText(webhookCall1.id)).toBeVisible();
  await expect(page.getByText('200')).toBeVisible(); // Response code

  // Sign out and sign in as user2
  await apiSignout({ page });
  await apiSignin({
    page,
    email: user2Data.user.email,
    redirectPath: `/t/${user2Data.team.url}/settings/webhooks`,
  });

  // Verify user2 can see their webhook
  await expect(page.getByText(webhookUrl2)).toBeVisible();
  // Verify user2 cannot see user1's webhook
  await expect(page.getByText(webhookUrl1)).not.toBeVisible();

  // Navigate to team2's webhook logs page
  await page.goto(`${getAppUrl()}/t/${user2Data.team.url}/settings/webhooks/${webhook2.id}`);

  // Verify user2 cannot see team1's webhook logs
  // The webhook call from team1 should not be visible
  await expect(page.getByText(webhookCall1.id)).not.toBeVisible();

  // Attempt to access user1's webhook detail page directly via URL
  await page.goto(`${getAppUrl()}/t/${user2Data.team.url}/settings/webhooks/${webhook1.id}`);

  // Verify access is denied - should show error or redirect
  // Based on the component, it shows a 404 error page
  await expect(page.getByRole('heading', { name: 'Webhook not found' })).toBeVisible();
});
