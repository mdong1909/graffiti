import { db } from "@graffiti/db/node";
import { documentAuditLogs } from "@graffiti/db/schema";
import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { customAlphabet } from "nanoid";
import { expect, test } from "../../fixtures/test";

import { apiSignin } from "../../fixtures/authentication";
import { waitForHydration } from "../../fixtures/hydration";

test.describe.configure({ mode: "parallel" });

const nanoid = customAlphabet("1234567890abcdef", 12);

test("[ADMIN][DOCUMENTS]: an admin finds a document by title and reads its audit logs", async ({
  page,
}) => {
  const title = `admin-documents-${nanoid()}`;

  const { user: admin } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const document = await seedPendingDocument(owner, team.id, ["recipient@test.graffiti.test"], {
    createDocumentOptions: { title },
  });

  const [recipient] = document.recipients;

  await db.insert(documentAuditLogs).values({
    envelopeId: document.id,
    type: "DOCUMENT_OPENED",
    data: {
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      recipientId: recipient.id,
      recipientRole: recipient.role,
    },
    name: recipient.name,
    email: recipient.email,
  });

  await apiSignin({
    page,
    email: admin.email,
    redirectPath: "/admin/documents",
  });

  await waitForHydration(page, 'input[type="search"]');

  await page.getByPlaceholder("Search by document title").fill(title);

  await page.getByRole("link", { name: title }).click();

  await expect(page).toHaveURL(new RegExp(`/admin/documents/${document.id}`));

  await page.getByRole("button", { name: "View Audit Logs" }).click();

  await expect(page.getByRole("button", { name: "View JSON" })).toHaveCount(1);
});

test("[ADMIN][DOCUMENTS]: an admin opens the unsealed documents list", async ({ page }) => {
  const { user: admin } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: admin.email,
    redirectPath: "/admin/unsealed-documents",
  });

  await expect(page.getByRole("heading", { name: "Unsealed Documents" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Stuck For" })).toBeVisible();
});
