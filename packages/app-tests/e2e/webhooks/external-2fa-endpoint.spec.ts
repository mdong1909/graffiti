import { TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { webhookCalls as webhookCallsTable, webhooks } from '@graffiti/db/schema';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { WEBHOOK_EVENT_TYPE } from '@graffiti/lib/types/webhook-event';
import { and, arrayContains, asc, eq } from 'drizzle-orm';
import { getAppUrl } from '../fixtures/app-url';
import type { Page } from '../fixtures/test';
import { expect, test } from '../fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../fixtures/authentication';
import { callFate } from '../fixtures/fate';
import type { FateResult } from '../fixtures/fate';
import { expectTextToBeVisible } from '../fixtures/generic';
import {
  canDeliverToWebhookReceiver,
  expectValidWebhookSignature,
  seedWebhook,
  startWebhookReceiver,
} from '../fixtures/webhook-receiver';

const EVENT_TYPE = WEBHOOK_EVENT_TYPE.RECIPIENT_EXTERNAL_2FA_REQUESTED;

/**
 * Calls a webhook route directly, as a client that ignores the page would.
 *
 * Returns the response text and the error code when the server refuses.
 */
const callWebhookRoute = async (
  page: Page,
  {
    route,
    teamId,
    input,
    method = 'POST',
  }: { route: string; teamId: number; input?: unknown; method?: 'GET' | 'POST' },
) => {
  const res = await page.context().request.fetch(`${getAppUrl()}/api/trpc/webhook.${route}`, {
    method,
    headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json', 'x-team-id': String(teamId) },
    data: method === 'POST' ? JSON.stringify({ json: input ?? null }) : undefined,
  });

  const text = await res.text();

  return {
    text,
    result: res.ok() ? 'OK' : (JSON.parse(text).error.json.data.code as string),
  };
};

const fateOutcome = (result: FateResult) => {
  if (result.ok) {
    return 'OK';
  }

  return AppError.parseFromJSON(result.error.issues?.appError)?.code ?? result.error.code;
};

const findEndpoints = async (teamId: number) => {
  return await db.query.webhooks.findMany({
    where: and(eq(webhooks.teamId, teamId), arrayContains(webhooks.events, [EVENT_TYPE])),
  });
};

test('[EXTERNAL_2FA_ENDPOINT]: set up, edit and delete the endpoint from the webhooks page', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks`,
  });

  const card = page.getByRole('region', { name: 'External 2FA codes' });

  await expect(card.getByText('Not set up')).toBeVisible();

  await card.getByRole('button', { name: 'Set up' }).click();
  await page.getByLabel('Endpoint URL*').fill('https://example.com/2fa');
  await page.getByRole('button', { name: 'Continue' }).click();

  // The secret is generated and shown once, so the sender cannot choose a weak one.
  await expect(page.getByRole('textbox', { name: 'Signing secret' })).toHaveValue(/^whsec_[A-Za-z0-9+/]{43}=$/);

  const shownSecret = await page.getByRole('textbox', { name: 'Signing secret' }).inputValue();
  const [endpoint] = await findEndpoints(team.id);

  expect(endpoint).toMatchObject({
    webhookUrl: 'https://example.com/2fa',
    events: [EVENT_TYPE],
    secret: shownSecret,
    enabled: true,
  });

  await page.getByRole('button', { name: 'Done' }).click();

  await expect(card.getByText('Active')).toBeVisible();
  await expect(card.getByText('https://example.com/2fa')).toBeVisible();

  // It is a team setting, not a row in the list of event webhooks.
  await expect(page.getByText('You have no webhooks yet.')).toBeVisible();

  await card.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Endpoint URL*').fill('https://example.com/moved');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(card.getByText('https://example.com/moved')).toBeVisible();

  expect(await findEndpoints(team.id)).toMatchObject([
    { webhookUrl: 'https://example.com/moved', secret: shownSecret },
  ]);

  await card.getByRole('button', { name: 'More options' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card.getByText('Not set up')).toBeVisible();

  expect(await findEndpoints(team.id)).toEqual([]);
});

test('[EXTERNAL_2FA_ENDPOINT]: one HTTPS endpoint per team, with a secret that no route gives out or replaces', async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: otherUser, team: otherTeam } = await seedUser();

  // The endpoint of another team does not count against this team.
  await seedWebhook({
    webhookUrl: 'https://example.com/other-team',
    events: [EVENT_TYPE],
    userId: otherUser.id,
    teamId: otherTeam.id,
  });

  await apiSignin({ page, email: user.email });

  const create = async (webhookUrl: string) =>
    await callWebhookRoute(page, { route: 'external2FAEndpoint.create', teamId: team.id, input: { webhookUrl } });

  expect((await create('http://example.com/plain')).result).toBe(AppErrorCode.WEBHOOK_HTTPS_REQUIRED);
  expect((await create('https://example.com/first')).result).toBe('OK');
  expect((await create('https://example.com/second')).result).toBe(AppErrorCode.WEBHOOK_EVENT_ALREADY_SUBSCRIBED);

  const [endpoint, ...otherEndpoints] = await findEndpoints(team.id);

  expect(otherEndpoints).toEqual([]);
  expect(endpoint.webhookUrl).toBe('https://example.com/first');

  const update = await callWebhookRoute(page, {
    route: 'external2FAEndpoint.update',
    teamId: team.id,
    input: { data: { webhookUrl: 'http://example.com/plain' } },
  });

  expect(update.result).toBe(AppErrorCode.WEBHOOK_HTTPS_REQUIRED);

  // The routes for team webhooks must not reach the endpoint, where they could swap its events or URL.
  const edit = await callFate(page, {
    kind: 'mutation',
    name: 'webhook.edit',
    input: {
      teamId: team.id,
      id: endpoint.id,
      data: {
        webhookUrl: 'https://example.com/hijacked',
        events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
        enabled: true,
      },
    },
    select: ['id'],
  });

  const remove = await callFate(page, {
    kind: 'mutation',
    name: 'webhook.delete',
    input: {
      teamId: team.id,
      id: endpoint.id,
    },
    select: ['id'],
  });

  expect(fateOutcome(edit)).toBe(AppErrorCode.NOT_FOUND);
  expect(fateOutcome(remove)).toBe(AppErrorCode.NOT_FOUND);
  expect(await findEndpoints(team.id)).toEqual([endpoint]);

  const list = await callFate(page, {
    kind: 'query',
    name: 'team',
    args: {
      url: team.url,
    },
    select: ['id', 'webhooks.id', 'webhooks.webhookUrl'],
  });
  const get = await callWebhookRoute(page, { route: 'external2FAEndpoint.get', teamId: team.id, method: 'GET' });

  expect(list).toMatchObject({
    ok: true,
    data: {
      webhooks: {
        items: [],
      },
    },
  });
  expect(get.text).toContain('https://example.com/first');
  expect(JSON.stringify(list) + get.text).not.toContain(endpoint.secret);
});

test('[EXTERNAL_2FA_ENDPOINT]: team members without manage permission cannot read or change the endpoint', async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const endpoint = await seedWebhook({
    webhookUrl: 'https://example.com/2fa',
    events: [EVENT_TYPE],
    userId: user.id,
    teamId: team.id,
  });

  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: member.email });

  const get = await callWebhookRoute(page, { route: 'external2FAEndpoint.get', teamId: team.id, method: 'GET' });

  expect(get.result).not.toBe('OK');
  expect(get.text).not.toContain('https://example.com/2fa');

  const mutations = [
    { route: 'external2FAEndpoint.update', input: { data: { webhookUrl: 'https://example.com/hijacked' } } },
    { route: 'external2FAEndpoint.test' },
    { route: 'external2FAEndpoint.delete' },
  ];

  for (const mutation of mutations) {
    const { result } = await callWebhookRoute(page, { ...mutation, teamId: team.id });

    expect(result, mutation.route).not.toBe('OK');
  }

  expect(await findEndpoints(team.id)).toEqual([endpoint]);
});

test('[EXTERNAL_2FA_ENDPOINT]: send test delivers a signed sample request, reports the answer and logs it without the code', async ({
  page,
}) => {
  test.skip(!canDeliverToWebhookReceiver, 'The server does not allow webhooks to 127.0.0.1');

  const { user, team } = await seedUser();

  const receiver = await startWebhookReceiver();

  try {
    const endpoint = await seedWebhook({
      webhookUrl: receiver.url,
      events: [EVENT_TYPE],
      userId: user.id,
      teamId: team.id,
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/t/${team.url}/settings/webhooks`,
    });

    const card = page.getByRole('region', { name: 'External 2FA codes' });

    await card.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Send test' }).click();
    await expectTextToBeVisible(page, 'Your endpoint responded with 200.');

    const [request] = receiver.requests;

    expectValidWebhookSignature(request, endpoint.secret ?? '');

    // The sample must not look like a code for a real recipient.
    expect(JSON.parse(request.body)).toMatchObject({
      type: EVENT_TYPE,
      data: { envelopeId: 'envelope_test', recipientId: 0, code: '000000' },
    });

    receiver.respondWith({ status: 503, body: '{"error":"SMS provider unavailable"}' });

    await card.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Send test' }).click();
    await expectTextToBeVisible(page, 'Your endpoint responded with 503.');

    const webhookCalls = await db.query.webhookCalls.findMany({
      where: eq(webhookCallsTable.webhookId, endpoint.id),
      orderBy: asc(webhookCallsTable.createdAt),
    });

    expect(
      webhookCalls.map(({ eventType, responseCode, responseBody }) => ({ eventType, responseCode, responseBody })),
    ).toEqual([
      { eventType: EVENT_TYPE, responseCode: 200, responseBody: '' },
      { eventType: EVENT_TYPE, responseCode: 503, responseBody: { error: 'SMS provider unavailable' } },
    ]);
    expect(JSON.stringify(webhookCalls)).not.toContain('000000');

    // The stored request has no code, so sending it again would deliver a broken request.
    const resend = await callFate(page, {
      kind: 'mutation',
      name: 'webhook.resendCall',
      input: {
        teamId: team.id,
        webhookId: endpoint.id,
        webhookCallId: webhookCalls[0].id,
      },
      select: ['id'],
    });

    expect(fateOutcome(resend)).toBe(AppErrorCode.INVALID_REQUEST);

    await card.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Logs' }).click();
    await page.getByRole('row').filter({ hasText: '503' }).click();
    await page.getByRole('button', { name: 'Response' }).click();
    await expectTextToBeVisible(page, 'SMS provider unavailable');
    await expect(page.getByRole('button', { name: 'Resend' })).not.toBeVisible();
  } finally {
    await receiver.close();
  }
});
