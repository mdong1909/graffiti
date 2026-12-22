import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";

import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import type { Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";
import { seedWebhook } from "../fixtures/webhook-receiver";

/**
 * Reads the team's webhooks the way an attacker would: directly, with the signed-in cookies, bypassing the UI.
 * The settings page is gated on MANAGE_TEAM, so going through the UI would only prove the page is hidden, not
 * that the data is protected.
 */
const readTeamWebhooks = async (page: Page, teamUrl: string) =>
  await callFate(page, {
    kind: "query",
    name: "team",
    args: {
      url: teamUrl,
    },
    select: ["id", "webhooks.id", "webhooks.webhookUrl"],
  });

test.describe("Webhook secret access", () => {
  test("team managers see their webhooks but not the signing secret", async ({ page }) => {
    const { owner, team } = await seedTeam();

    const webhook = await seedWebhook({
      webhookUrl: "https://example.com/hook",
      events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
      userId: owner.id,
      teamId: team.id,
    });

    await apiSignin({ page, email: owner.email, redirectPath: null });
    await page.goto(`/t/${team.url}/settings/webhooks`);

    const result = await readTeamWebhooks(page, team.url);
    const body = JSON.stringify(result);

    expect(result.ok).toBe(true);
    expect(body).toContain("https://example.com/hook");
    // The secret is only shown once, when the webhook is created.
    expect(body).not.toContain(webhook.secret);
  });

  test("team members without manage permission cannot list webhooks", async ({ page }) => {
    const { owner, team } = await seedTeam();

    await seedWebhook({
      webhookUrl: "https://example.com/hook",
      events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
      userId: owner.id,
      teamId: team.id,
    });

    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

    await apiSignin({ page, email: member.email, redirectPath: null });
    await page.goto(`/t/${team.url}/documents`);

    const result = await readTeamWebhooks(page, team.url);

    expect(result).toMatchObject({
      ok: true,
      data: {
        webhooks: {
          items: [],
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain("https://example.com/hook");
  });
});
