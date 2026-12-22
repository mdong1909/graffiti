import { db } from "@graffiti/db/node";
import { webhookCalls } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/lib/types/webhook-event";
import { count, eq } from "drizzle-orm";

import { apiSignin, checkSessionValid } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { expectTextToBeVisible } from "../fixtures/generic";
import { waitForHydration } from "../fixtures/hydration";
import type { Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";
import {
  canDeliverToWebhookReceiver,
  expectValidWebhookSignature,
  seedWebhook,
  startWebhookReceiver,
} from "../fixtures/webhook-receiver";

const seedDocumentCompletedWebhook = async ({
  userId,
  teamId,
  enabled = true,
  webhookUrl = "https://example.invalid/webhook",
}: {
  userId: number;
  teamId: number;
  enabled?: boolean;
  webhookUrl?: string;
}) =>
  await seedWebhook({
    webhookUrl,
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED],
    enabled,
    userId,
    teamId,
  });

// The delivery job runs in a Workflow and records each attempt as a `WebhookCall`, so a count above
// zero needs a poll, and zero only rules out an attempt that has already happened.
const countDeliveryAttempts = async (webhookId: string) => {
  const [result] = await db
    .select({ total: count() })
    .from(webhookCalls)
    .where(eq(webhookCalls.webhookId, webhookId));

  return assertFound(result, "delivery attempt count").total;
};

const requestTestWebhook = async (
  page: Page,
  { teamId, webhookId }: { teamId: number; webhookId: string },
) =>
  await callFate(page, {
    kind: "mutation",
    name: "webhook.test",
    input: {
      teamId,
      id: webhookId,
      event: WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED,
    },
    select: ["id"],
  });

test("[WEBHOOKS]: test webhook only delivers to the selected webhook", async ({ page }) => {
  const { user, team } = await seedUser();

  const selectedWebhook = await seedDocumentCompletedWebhook({ userId: user.id, teamId: team.id });
  const otherWebhook = await seedDocumentCompletedWebhook({ userId: user.id, teamId: team.id });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks/${selectedWebhook.id}`,
  });

  await page.getByRole("button", { name: "Test", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send" }).click();

  await expectTextToBeVisible(page, "Test webhook queued");

  await expect
    .poll(async () => await countDeliveryAttempts(selectedWebhook.id), { timeout: 30_000 })
    .toBeGreaterThan(0);
  expect(await countDeliveryAttempts(otherWebhook.id)).toBe(0);
});

test("[WEBHOOKS]: test webhook sends a signed document event and can be resent with the same event ID", async ({
  page,
}) => {
  test.skip(!canDeliverToWebhookReceiver, "The server does not allow webhooks to 127.0.0.1");

  const { user, team } = await seedUser();

  const receiver = await startWebhookReceiver();

  try {
    const webhook = await seedDocumentCompletedWebhook({
      userId: user.id,
      teamId: team.id,
      webhookUrl: receiver.url,
    });

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/t/${team.url}/settings/webhooks/${webhook.id}`,
    });

    await page.getByRole("button", { name: "Test", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Send" }).click();

    await expect.poll(() => receiver.requests.length, { timeout: 30_000 }).toBe(1);

    const [request] = receiver.requests;

    expectValidWebhookSignature(request, webhook.secret ?? "");
    expect(request.headers["x-graffiti-secret"]).toBeUndefined();

    const event = JSON.parse(request.body);

    expect(event).toMatchObject({
      id: request.headers["webhook-id"],
      type: "document.completed",
      data: {
        envelopeId: expect.any(String),
        recipients: [expect.objectContaining({ envelopeId: expect.any(String) })],
      },
    });
    expect(Object.keys(event)).toEqual(["id", "type", "timestamp", "data"]);
    expect(event.data).not.toHaveProperty("Recipient");
    expect(event.data).not.toHaveProperty("id");

    await page.reload();
    // The logs arrive rendered on the server, so the row is clickable only once React takes over.
    await waitForHydration(page, "tbody tr");
    await page.getByRole("row").filter({ hasText: "document.completed" }).click();
    await page.getByRole("button", { name: "Resend" }).click();

    await expect.poll(() => receiver.requests.length, { timeout: 30_000 }).toBe(2);

    const resent = receiver.requests[1];

    expectValidWebhookSignature(resent, webhook.secret ?? "");
    expect(resent.headers["webhook-id"]).toBe(request.headers["webhook-id"]);
    expect(JSON.parse(resent.body).data).toEqual(event.data);
  } finally {
    await receiver.close();
  }
});

test("[WEBHOOKS]: disabled webhooks cannot be tested", async ({ page }) => {
  const { user, team } = await seedUser();

  const webhook = await seedDocumentCompletedWebhook({
    userId: user.id,
    teamId: team.id,
    enabled: false,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/webhooks/${webhook.id}`,
  });

  await expect(page.getByRole("button", { name: "Test", exact: true })).toBeDisabled();

  const result = await requestTestWebhook(page, { teamId: team.id, webhookId: webhook.id });

  expect(result.ok).toBe(false);
  expect(JSON.stringify(result)).toContain("Webhook is disabled");
  expect(await countDeliveryAttempts(webhook.id)).toBe(0);
});

test("[WEBHOOKS]: users cannot test another team's webhook", async ({ page }) => {
  const { user: owner, team: ownerTeam } = await seedUser();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  const webhook = await seedDocumentCompletedWebhook({ userId: owner.id, teamId: ownerTeam.id });

  await apiSignin({ page, email: outsider.email });

  expect(await checkSessionValid(page)).toBe(true);

  for (const teamId of [ownerTeam.id, outsiderTeam.id]) {
    const result = await requestTestWebhook(page, { teamId, webhookId: webhook.id });

    expect(result.ok).toBe(false);
  }

  expect(await countDeliveryAttempts(webhook.id)).toBe(0);
});
