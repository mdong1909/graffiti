import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { showFileDetails } from "../fixtures/documents";
import { findFilePath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";

test("[DOCUMENTS]: resending from a signer's row shows the new email in the audit logs without a reload", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const recipientEmail = `resend-logs-${Date.now()}@test.graffiti.test`;

  const document = await seedPendingDocument(user, team.id, [recipientEmail]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFilePath(document.id),
  });

  await showFileDetails(page);

  const resentEntry = page.getByText(`You resent an email to ${recipientEmail}`);

  await expect(page.getByRole("heading", { name: "Audit Logs" })).toBeVisible();
  await expect(resentEntry).toHaveCount(0);

  await page.getByRole("button", { name: "Resend" }).click();
  await expect(page.getByRole("button", { name: "Sent" })).toBeVisible();
  await expect(resentEntry).toBeVisible();
});
