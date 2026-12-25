import { seedCompletedDocument, seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { openDocument } from "../fixtures/documents";
import { openDropdownMenu } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

test("[DOCUMENTS]: a document that has been sent cannot be deleted, only cancelled", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedPendingDocument(user, team.id, ["signer@test.graffiti.test"], {
    createDocumentOptions: { title: "Sent contract" },
  });
  await seedCompletedDocument(user, team.id, ["signer@test.graffiti.test"], {
    createDocumentOptions: { title: "Completed contract" },
  });
  await apiSignin({ page, email: user.email, redirectPath: "/files" });

  await openDropdownMenu(page, await openDocument(page, "Sent contract"));
  await expect(page.getByRole("menuitem", { name: "Cancel" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);

  await page.goto("/files");
  await openDropdownMenu(page, await openDocument(page, "Completed contract"));
  await expect(page.getByRole("menuitem")).toHaveText(["Download", "Audit Logs", "Duplicate"]);
});
