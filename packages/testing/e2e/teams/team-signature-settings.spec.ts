import { seedTeamDocumentWithMeta } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: every way of signing is offered", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/settings/team",
  });

  const document = await seedTeamDocumentWithMeta(team);

  await page.goto(`/sign/${document.recipients[0].token}`);
  await page.getByTestId("signature-pad-dialog-button").click();

  // Check the tab values
  await expect(page.getByRole("tab", { name: "Type" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Upload" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Draw" })).toBeVisible();
});
