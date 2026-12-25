import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { showFileDetails } from "../fixtures/documents";
import { findFilePath } from "../fixtures/file-paths";
import { openDropdownMenu } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

test("[DOCUMENTS]: resending from the document page shows the new email in recent activity without a reload", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const recipientEmail = `resend-activity-${Date.now()}@test.graffiti.test`;

  const document = await seedPendingDocument(user, team.id, [recipientEmail]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFilePath(document.id),
  });

  await showFileDetails(page);

  const resentEntry = page.getByText(`You resent an email to ${recipientEmail}`);

  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  await expect(resentEntry).toHaveCount(0);

  await openDropdownMenu(page, page.getByTestId("document-page-view-action-btn"));
  await page.getByRole("menuitem", { name: "Resend" }).click();

  await page.getByLabel(recipientEmail).click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expect(page.getByText("Document resent", { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  await expect(resentEntry).toBeVisible();
});
