import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignin } from "../../fixtures/authentication";
import { callFate } from "../../fixtures/fate";
import { expect, test } from "../../fixtures/test";
import { seedWebhook } from "../../fixtures/webhook-receiver";

test.describe.configure({ mode: "parallel" });

const WEBHOOK_SELECT = ["id", "webhookUrl"];

const seedTeamWebhook = async () => {
  const { owner, team } = await seedTeam();

  const webhook = await seedWebhook({
    webhookUrl: "https://example.com/fate-access-hook",
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
    userId: owner.id,
    teamId: team.id,
  });

  return { owner, team, webhook };
};

const editInput = (teamId: number, id: string) => ({
  teamId,
  id,
  data: {
    webhookUrl: "https://example.com/taken-over",
    events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
    enabled: true,
  },
});

test("[FATE_WEBHOOKS]: a signed-out caller can neither read nor change a webhook", async () => {
  const { team, webhook } = await seedTeamWebhook();
  const api = await newAnonymousApi();

  const read = await callFate(api, {
    kind: "query",
    name: "webhook",
    args: {
      id: webhook.id,
    },
    select: WEBHOOK_SELECT,
  });

  expect(read).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  const edit = await callFate(api, {
    kind: "mutation",
    name: "webhook.edit",
    input: editInput(team.id, webhook.id),
    select: WEBHOOK_SELECT,
  });

  expect(edit).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });
});

test("[FATE_WEBHOOKS]: another team's webhook is invisible and cannot be changed", async ({
  page,
}) => {
  const { team, webhook } = await seedTeamWebhook();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  await apiSignin({ page, email: outsider.email, redirectPath: null });

  const read = await callFate(page, {
    kind: "query",
    name: "webhook",
    args: {
      id: webhook.id,
    },
    select: WEBHOOK_SELECT,
  });

  expect(read).toEqual({
    id: "1",
    ok: true,
    data: null,
  });

  const calls = await callFate(page, {
    kind: "query",
    name: "webhookCalls",
    args: {
      webhookId: webhook.id,
    },
    select: ["id", "count"],
  });

  expect(calls).toMatchObject({
    ok: true,
    data: null,
  });

  for (const teamId of [team.id, outsiderTeam.id]) {
    for (const [name, input] of [
      ["webhook.edit", editInput(teamId, webhook.id)],
      ["webhook.delete", { teamId, id: webhook.id }],
    ] as const) {
      const result = await callFate(page, {
        kind: "mutation",
        name,
        input,
        select: WEBHOOK_SELECT,
      });

      expect(result.ok).toBe(false);
    }
  }

  const ownTeam = await callFate(page, {
    kind: "query",
    name: "team",
    args: {
      url: team.url,
    },
    select: ["id"],
  });

  expect(ownTeam).toMatchObject({
    ok: true,
    data: null,
  });
});

test("[FATE_WEBHOOKS]: a team member without the manage role cannot read, create or change webhooks", async ({
  page,
}) => {
  const { team, webhook } = await seedTeamWebhook();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: member.email, redirectPath: null });

  const read = await callFate(page, {
    kind: "query",
    name: "webhook",
    args: {
      id: webhook.id,
    },
    select: WEBHOOK_SELECT,
  });

  expect(read).toMatchObject({
    ok: true,
    data: null,
  });

  const create = await callFate(page, {
    kind: "mutation",
    name: "webhook.create",
    input: {
      teamId: team.id,
      webhookUrl: "https://example.com/member-hook",
      events: [WEBHOOK_EVENT_TYPE.DOCUMENT_SENT],
      enabled: true,
    },
    select: ["id", "secret"],
  });

  expect(create.ok).toBe(false);

  const edit = await callFate(page, {
    kind: "mutation",
    name: "webhook.edit",
    input: editInput(team.id, webhook.id),
    select: WEBHOOK_SELECT,
  });

  expect(edit.ok).toBe(false);
});
