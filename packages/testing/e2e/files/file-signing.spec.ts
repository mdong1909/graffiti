import { seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { findFilePath } from "../fixtures/file-paths";
import { getKonvaElementCountForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";

test("[FILES]: the panel draws the fields a signer still has to fill in", async ({ page }) => {
  const { user: owner, team } = await seedUser();
  const envelope = await seedPendingDocument(owner, team.id, [seedTestEmail()]);

  await apiSignin({ page, email: owner.email, redirectPath: await findFilePath(envelope.id) });
  await expect(page.locator(".konva-container canvas").first()).toBeVisible({ timeout: 30_000 });

  await expect.poll(async () => await getKonvaElementCountForPage(page, 1, ".field-group")).toBe(1);
});
