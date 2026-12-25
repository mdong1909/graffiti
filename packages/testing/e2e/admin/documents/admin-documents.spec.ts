import { db } from "@db/client";
import { documentAuditLogs } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { customAlphabet } from "nanoid";

import { apiSignin } from "../../fixtures/authentication";
import { openSearch } from "../../fixtures/search";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const nanoid = customAlphabet("1234567890abcdef", 12);

test("[ADMIN][DOCUMENTS]: an admin finds a document by title and reads its audit logs", async ({
  page,
}) => {
  const title = `admin-documents-${nanoid()}`;

  const { user: admin } = await seedUser();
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
      accessAuth: [],
    },
    name: recipient.name,
    email: recipient.email,
  });

  await apiSignin({
    page,
    email: admin.email,
    redirectPath: "/admin/documents",
  });

  const search = await openSearch(page);

  await search.fill(title);
  await search.press("Enter");
  await expect(page.getByText(`Matches for “${title}”`)).toBeVisible();

  await page.getByRole("cell", { name: title }).getByRole("link").click();

  await expect(page).toHaveURL(new RegExp(`/admin/documents/${document.id}`));

  await expect(page.getByText("its recipients can no longer be changed or removed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete Document" })).toHaveCount(0);

  await page.getByRole("button", { name: "View Audit Logs" }).click();

  await expect(page.getByRole("button", { name: "View JSON" })).toHaveCount(1);
});

test("[ADMIN][DOCUMENTS]: an admin opens the unsealed documents list", async ({ page }) => {
  const { user: admin } = await seedUser();

  await apiSignin({
    page,
    email: admin.email,
    redirectPath: "/admin/unsealed-documents",
  });

  await expect(page.getByRole("heading", { name: "Unsealed Documents" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Stuck For" })).toBeVisible();
});
