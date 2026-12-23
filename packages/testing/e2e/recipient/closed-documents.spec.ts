import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedClosedDocument = async (status: DocumentStatus) => {
  const { user, team } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [seedTestEmail(), seedTestEmail()]);
  const [first, second] = document.recipients;

  await db
    .update(envelopes)
    .set({
      status,
    })
    .where(eq(envelopes.id, document.id));

  return { first, second };
};

test("[CLOSED_DOCUMENT]: the link to a cancelled document says so instead of asking for a signature", async ({
  page,
}) => {
  const { first, second } = await seedClosedDocument(DocumentStatus.CANCELLED);

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
    })
    .where(eq(recipients.id, second.id));

  for (const path of [first.token, `${first.token}/waiting`, second.token]) {
    await page.goto(`/sign/${path}`);
    await expect(page.getByRole("heading", { name: "Document Cancelled" })).toBeVisible();
  }

  await page.goto(`/sign/${second.token}/complete`);
  await expect(page.getByText("Document no longer available to sign")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download" })).toHaveCount(0);
});

test("[CLOSED_DOCUMENT]: only the person who rejected a document is told they did", async ({
  page,
}) => {
  const { first, second } = await seedClosedDocument(DocumentStatus.REJECTED);

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.REJECTED,
    })
    .where(eq(recipients.id, first.id));

  await page.goto(`/sign/${first.token}`);
  await expect(page.getByText("You have rejected this document")).toBeVisible();

  await page.goto(`/sign/${second.token}`);
  await expect(
    page.getByText("Someone else asked to sign this document rejected it"),
  ).toBeVisible();
  await expect(page.getByText("You have rejected this document")).toHaveCount(0);
});
