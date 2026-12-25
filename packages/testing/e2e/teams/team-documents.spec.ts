import { seedTeamDocuments } from "@db/seed/documents";

import { apiSignin } from "../fixtures/authentication";
import { openDocument } from "../fixtures/documents";
import { clickDropdownMenuItem, expectStatusTextToBeVisible } from "../fixtures/generic";
import { test } from "../fixtures/test";

test("[TEAMS]: resend pending team document", async ({ page }) => {
  const { teamMember2: currentUser } = await seedTeamDocuments();

  await apiSignin({
    page,
    email: currentUser.email,
    redirectPath: "/files",
  });

  await clickDropdownMenuItem(page, await openDocument(page, "Pending"), "Resend");

  await page
    .getByRole("dialog", { name: "Resend Document" })
    .getByLabel("test.graffiti.test")
    .first()
    .click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expectStatusTextToBeVisible(page, "Document resent");
});
