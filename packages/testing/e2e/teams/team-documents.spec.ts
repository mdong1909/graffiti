import { seedTeamDocuments } from "@db/seed/documents";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import {
  checkDocumentCounts,
  checkDocumentTabCount,
  openDocument,
  toggleDocumentSenderFilter,
} from "../fixtures/documents";
import { clickDropdownMenuItem, expectStatusTextToBeVisible } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: check team documents count", async ({ page }) => {
  const { teamOwner, teamMember2 } = await seedTeamDocuments();

  // Run the test twice, once with the team owner and once with a team member to ensure the counts are the same.
  for (const user of [teamOwner, teamMember2]) {
    await apiSignin({
      page,
      email: user.email,
      redirectPath: "/esignature",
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
  const { teamMember2: currentUser } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: currentUser.email,
    redirectPath: "/esignature?status=PENDING",
  });

  await clickDropdownMenuItem(page, await openDocument(page, "Pending"), "Resend");

  await page.getByRole("dialog").getByLabel("test.graffiti.test").first().click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expectStatusTextToBeVisible(page, "Document resent");
});

test("[TEAMS]: delete draft team document", async ({ page }) => {
  const { teamOwner, teamMember2: teamEmailMember, teamMember3 } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: teamMember3.email,
    redirectPath: "/esignature?status=DRAFT",
  });

  await clickDropdownMenuItem(page, await openDocument(page, "Draft"), "Delete");

  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/esignature");

  await checkDocumentTabCount(page, "Draft", 1);

  // Should be hidden for all team members.
  await apiSignout({ page });

  // Run the test twice, one with the team owner and once with the team member email to ensure the counts are the same.
  for (const user of [teamOwner, teamEmailMember]) {
    await apiSignin({
      page,
      email: user.email,
      redirectPath: "/esignature",
    });

    // Check document counts.
    await checkDocumentCounts(page, { inbox: 0, pending: 2, completed: 1, draft: 1, all: 4 });

    await apiSignout({ page });
  }
});

test("[TEAMS]: a filter on a sender who isn't in the team any more can be cleared", async ({
  page,
}) => {
  const { teamOwner } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: teamOwner.email,
    redirectPath: "/esignature?senderIds=999999999",
  });

  await page.getByRole("button", { name: "Sender: 1 picked" }).click();
  await page.getByRole("menuitem", { name: "Clear" }).click();

  await expect(page).not.toHaveURL(/senderIds=\d/);
  await expect(page.getByRole("button", { name: "Sender: 1 picked" })).toHaveCount(0);
  await checkDocumentTabCount(page, "All", 5);
});
