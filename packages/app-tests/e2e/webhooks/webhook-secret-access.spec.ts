import { TeamMemberRole } from '@graffiti/db/enums';
import { seedTeam, seedTeamMember } from '@graffiti/db/seed/teams';
import { WEBHOOK_EVENT_TYPE } from '@graffiti/lib/types/webhook-event';
import type { Page } from '../fixtures/test';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';
import { seedWebhook } from '../fixtures/webhook-receiver';

/**
 * Calls the procedure the way an attacker would — directly, from the authenticated browser
 * context, bypassing the UI entirely. The settings page is gated on MANAGE_TEAM, so going
 * through the UI would only prove the page is hidden, not that the data is protected.
 */
const callGetTeamWebhooks = async (page: Page, teamId: number) =>
  await page.evaluate(async (id) => {
    const response = await fetch('/api/trpc/webhook.getTeamWebhooks', {
      method: 'GET',
      headers: { 'content-type': 'application/json', 'x-team-id': String(id) },
    });

    return { status: response.status, body: await response.text() };
  }, teamId);

test.describe('Webhook secret access', () => {
  test('team managers see their webhooks but not the signing secret', async ({ page }) => {
    const { owner, team } = await seedTeam();

    const webhook = await seedWebhook({
      webhookUrl: 'https://example.com/hook',
      events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
      userId: owner.id,
      teamId: team.id,
    });

    await apiSignin({ page, email: owner.email });
    await page.goto(`/t/${team.url}/settings/webhooks`);

    const { status, body } = await callGetTeamWebhooks(page, team.id);

    expect(status).toBe(200);
    expect(body).toContain('https://example.com/hook');
    // The secret is only shown once, when the webhook is created.
    expect(body).not.toContain(webhook.secret);
  });

  test('team members without manage permission cannot list webhooks', async ({ page }) => {
    const { owner, team } = await seedTeam();

    await seedWebhook({
      webhookUrl: 'https://example.com/hook',
      events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
      userId: owner.id,
      teamId: team.id,
    });

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

    await apiSignin({ page, email: member.email });
    await page.goto(`/t/${team.url}/documents`);

    const { status, body } = await callGetTeamWebhooks(page, team.id);

    expect(body).not.toContain('https://example.com/hook');
    expect(status).not.toBe(200);
  });
});
