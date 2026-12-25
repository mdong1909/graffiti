import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import {
  seedCancelledDocument,
  seedCompletedDocument,
  seedDraftDocument,
  seedPendingDocument,
} from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentStatus, SigningStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { findFilePath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const titled = (title: string) => ({
  createDocumentOptions: {
    title,
  },
});

const openDocuments = async (page: Page) => {
  const { user, team } = await seedUser();

  await seedDraftDocument(user, team.id, [], titled("Draft contract"));
  await seedCompletedDocument(user, team.id, [user], titled("Completed contract"));
  await seedPendingDocument(user, team.id, [user], titled("Contract to sign"));
  await seedCancelledDocument(user, team.id, [user], titled("Cancelled contract"));

  const rejected = await seedPendingDocument(user, team.id, [user], titled("Rejected contract"));

  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, rejected.id));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/esignature",
  });
};

const row = (page: Page, title: string) => page.locator("tbody tr", { hasText: title });

test("[OPEN_DOCUMENT]: a click anywhere on a row opens the contract, whatever its status", async ({
  page,
}) => {
  await openDocuments(page);

  await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);

  for (const { title, actions } of [
    { title: "Draft contract", actions: ["Download", "Audit Logs", "Duplicate"] },
    {
      title: "Contract to sign",
      actions: [
        "Resend",
        "Signing Links",
        "View setup",
        "Download",
        "Audit Logs",
        "Duplicate",
        "Cancel",
      ],
    },
    { title: "Completed contract", actions: ["Download", "Audit Logs", "Duplicate"] },
    { title: "Rejected contract", actions: ["Audit Logs", "Duplicate"] },
    { title: "Cancelled contract", actions: ["Audit Logs", "Duplicate"] },
  ]) {
    await row(page, title).getByRole("cell").last().click();
    await expect(page).toHaveURL(/\/files\?file=/);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    await page.getByTestId("document-page-view-action-btn").click();
    await expect(page.getByRole("menuitem")).toHaveText(actions);
    await page.goto("/esignature");
  }
});

test("[OPEN_DOCUMENT]: ticking a row or opening its recipients stays on the list", async ({
  page,
}) => {
  await openDocuments(page);

  await row(page, "Contract to sign").getByRole("checkbox").click();
  await expect(page.getByText(/1\s*selected/)).toBeVisible();
  await row(page, "Contract to sign").getByRole("button", { name: "Recipients" }).click();
  await expect(page.getByText("Opened", { exact: true })).toBeVisible();
  await expect(page).toHaveURL("/esignature");
});

test("[OPEN_DOCUMENT]: a held Cmd or Ctrl opens the contract in a new tab", async ({
  page,
  context,
}) => {
  await openDocuments(page);

  const opened = context.waitForEvent("page");

  await row(page, "Draft contract")
    .getByRole("cell")
    .last()
    .click({ modifiers: ["ControlOrMeta"] });

  await expect(await opened).toHaveURL(/\/files\?file=/);
  await expect(page).toHaveURL("/esignature");
});

test("[OPEN_DOCUMENT]: an agent can still sign in their own name once the team has signed", async ({
  page,
}) => {
  const { user, team } = await seedUser({ setTeamEmailAsOwner: true });
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  const contract = await seedPendingDocument(
    user,
    team.id,
    [user, agent],
    titled("Shared contract"),
  );
  const ofTeam = assertFound(
    contract.recipients.find(({ email }) => email === user.email),
    "team recipient",
  );
  const ofAgent = assertFound(
    contract.recipients.find(({ email }) => email === agent.email),
    "agent recipient",
  );

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
    })
    .where(eq(recipients.id, ofTeam.id));

  await apiSignin({
    page,
    email: agent.email,
    redirectPath: await findFilePath(contract.id),
  });

  await expect(page.getByRole("link", { name: "Sign", exact: true })).toHaveAttribute(
    "href",
    `/sign/${ofAgent.token}`,
  );
});

test("[OPEN_DOCUMENT]: an agent can sign from the contract when the team's address was asked to", async ({
  page,
}) => {
  const { user, team } = await seedUser({ setTeamEmailAsOwner: true });
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await seedPendingDocument(user, team.id, [user], titled("Team contract"));
  await apiSignin({
    page,
    email: agent.email,
    redirectPath: "/esignature",
  });

  await row(page, "Team contract").getByRole("cell").last().click();
  await expect(page.getByRole("link", { name: "Sign", exact: true })).toBeVisible();
});
