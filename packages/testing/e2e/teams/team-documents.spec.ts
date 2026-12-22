import { DocumentVisibility, TeamMemberRole } from "@graffiti/db/enums";
import { seedBlankDocument, seedTeamDocuments } from "@graffiti/db/seed/documents";
import { seedTeam, seedTeamMember } from "@graffiti/db/seed/teams";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import {
  checkDocumentCounts,
  checkDocumentTabCount,
  toggleDocumentSenderFilter,
} from "../fixtures/documents";
import { getEnvelopeEditorSettingsTrigger } from "../fixtures/envelope-editor";
import { clickDropdownMenuItem, expectStatusTextToBeVisible } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const openVisibilitySettings = async (page: Page) => {
  await getEnvelopeEditorSettingsTrigger(page).click();
  await expect(page.getByRole("heading", { name: "Document Settings" })).toBeVisible();
  await page.getByRole("button", { name: "Security" }).click();
};

test("[TEAMS]: check team documents count", async ({ page }) => {
  const { team, teamOwner, teamMember2 } = await seedTeamDocuments();

  // Run the test twice, once with the team owner and once with a team member to ensure the counts are the same.
  for (const user of [teamOwner, teamMember2]) {
    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Check document counts.
    await checkDocumentCounts(page, { inbox: 0, pending: 2, completed: 1, draft: 2, all: 5 });

    // Apply filter.
    await toggleDocumentSenderFilter(page, teamMember2.name ?? "");

    // Check counts after filtering.
    await checkDocumentCounts(page, { inbox: 0, pending: 2, completed: 0, draft: 1, all: 3 });

    await apiSignout({ page });
  }
});

test("[TEAMS]: resend pending team document", async ({ page }) => {
  const { team, teamMember2: currentUser } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: currentUser.email,
    redirectPath: `/t/${team.url}/documents?status=PENDING`,
  });

  const actionBtn = page.getByTestId("document-table-action-btn").first();
  await expect(actionBtn).toBeAttached();
  await clickDropdownMenuItem(page, actionBtn, "Resend");

  await page.getByLabel("test.graffiti.test").first().click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expectStatusTextToBeVisible(page, "Document resent");
});

test("[TEAMS]: delete draft team document", async ({ page }) => {
  const { team, teamOwner, teamMember2: teamEmailMember, teamMember3 } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: teamMember3.email,
    redirectPath: `/t/${team.url}/documents?status=DRAFT`,
  });

  const actionBtn = page.getByTestId("document-table-action-btn").first();
  await expect(actionBtn).toBeVisible();
  await clickDropdownMenuItem(page, actionBtn, "Delete");

  await page.getByRole("button", { name: "Delete" }).click();

  await checkDocumentTabCount(page, "Draft", 1);

  // Should be hidden for all team members.
  await apiSignout({ page });

  // Run the test twice, one with the team owner and once with the team member email to ensure the counts are the same.
  for (const user of [teamOwner, teamEmailMember]) {
    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    // Check document counts.
    await checkDocumentCounts(page, { inbox: 0, pending: 2, completed: 1, draft: 1, all: 4 });

    await apiSignout({ page });
  }
});

test("[TEAMS]: check that ADMIN role can change document visibility", async ({ page }) => {
  const { team } = await seedTeam();

  const adminUser = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.ADMIN,
  });

  const document = await seedBlankDocument(adminUser, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.MANAGER_AND_ABOVE,
    },
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit`,
  });

  await openVisibilitySettings(page);
  await page.getByTestId("documentVisibilitySelectValue").click();
  await page.getByRole("option", { name: "Admins only" }).click();
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByRole("heading", { name: "Document Settings" })).toBeHidden();

  await openVisibilitySettings(page);
  await expect(page.getByTestId("documentVisibilitySelectValue")).toContainText("Admins only");
});

test("[TEAMS]: check that MEMBER role cannot make EVERYONE documents stricter", async ({
  page,
}) => {
  const { team } = await seedTeam();

  const teamMember = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });

  const document = await seedBlankDocument(teamMember, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.EVERYONE,
    },
  });

  await apiSignin({
    page,
    email: teamMember.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit`,
  });

  await openVisibilitySettings(page);
  await expect(page.getByTestId("documentVisibilitySelectValue")).toHaveText("Everyone");

  await page.getByTestId("documentVisibilitySelectValue").click();
  await expect(page.getByRole("option", { name: "Managers and above" })).toBeDisabled();
  await expect(page.getByRole("option", { name: "Admins only" })).toBeDisabled();
});

test("[TEAMS]: check that MEMBER role cannot change visibility of MANAGER_AND_ABOVE documents", async ({
  page,
}) => {
  const { team } = await seedTeam();

  const teamMember = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });

  const document = await seedBlankDocument(teamMember, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.MANAGER_AND_ABOVE,
    },
  });

  await apiSignin({
    page,
    email: teamMember.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit`,
  });

  await openVisibilitySettings(page);
  await expect(page.getByTestId("documentVisibilitySelectValue")).toHaveText("Managers and above");
  await expect(page.getByTestId("documentVisibilitySelectValue")).toBeDisabled();
});

test("[TEAMS]: check that MEMBER role cannot change visibility of ADMIN documents", async ({
  page,
}) => {
  const { team } = await seedTeam();

  const teamMember = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });

  const document = await seedBlankDocument(teamMember, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
    },
  });

  await apiSignin({
    page,
    email: teamMember.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit`,
  });

  await openVisibilitySettings(page);
  await expect(page.getByTestId("documentVisibilitySelectValue")).toHaveText("Admins only");
  await expect(page.getByTestId("documentVisibilitySelectValue")).toBeDisabled();
});

test("[TEAMS]: check that MANAGER role cannot change visibility of ADMIN documents", async ({
  page,
}) => {
  const { team } = await seedTeam();

  const teamManager = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MANAGER,
  });

  const document = await seedBlankDocument(teamManager, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
    },
  });

  await apiSignin({
    page,
    email: teamManager.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit`,
  });

  await openVisibilitySettings(page);
  await expect(page.getByTestId("documentVisibilitySelectValue")).toHaveText("Admins only");
  await expect(page.getByTestId("documentVisibilitySelectValue")).toBeDisabled();
});
