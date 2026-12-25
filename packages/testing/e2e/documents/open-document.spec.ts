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
import { openDocument } from "../fixtures/documents";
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
    redirectPath: "/files",
  });
};

test("[OPEN_DOCUMENT]: its file opens the contract with what its status allows", async ({
  page,
}) => {
  await openDocuments(page);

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
    const menu = await openDocument(page, title);

    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await menu.click();
    await expect(page.getByRole("menuitem")).toHaveText(actions);
    await page.goto("/files");
  }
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
    redirectPath: "/files",
  });

  await openDocument(page, "Team contract");
  await expect(page.getByRole("link", { name: "Sign", exact: true })).toBeVisible();
});

test("[OPEN_DOCUMENT]: someone whose signing link ran out isn't offered to sign", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const contract = await seedPendingDocument(user, team.id, [user], titled("Expired contract"));

  await db
    .update(recipients)
    .set({
      expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    })
    .where(eq(recipients.envelopeId, contract.id));
  await apiSignin({ page, email: user.email, redirectPath: "/files" });

  await openDocument(page, "Expired contract");
  await expect(page.getByRole("link", { name: "Sign", exact: true })).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Activity" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Waiting for you" })).toHaveCount(0);
});
