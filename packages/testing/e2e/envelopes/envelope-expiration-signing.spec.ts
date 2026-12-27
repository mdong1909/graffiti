import { db } from "@db/client";
import { recipients as recipientsTable } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[ENVELOPE_EXPIRATION]: a recipient can open the document until their deadline, then is told it has passed", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    recipients: ["expired-recipient@test.graffiti.test"],
    estateId: team.id,
  });

  const recipient = recipients[0];

  const setExpiresAt = async (expiresAt: Date) =>
    await db
      .update(recipientsTable)
      .set({
        expiresAt,
      })
      .where(eq(recipientsTable.id, recipient.id));

  await setExpiresAt(new Date(Date.now() + 60 * 60 * 1000));
  await page.goto(`/sign/${recipient.token}`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await setExpiresAt(new Date(Date.now() - 60_000));
  await page.goto(`/sign/${recipient.token}`);
  await page.waitForURL(`/sign/${recipient.token}/expired`);

  await expect(page.getByText("Signing Deadline Expired")).toBeVisible();
  await expect(page.getByText("The signing deadline for this document has passed")).toBeVisible();
});
