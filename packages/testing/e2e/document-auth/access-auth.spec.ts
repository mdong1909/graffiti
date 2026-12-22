import { db } from "@db/client";
import { recipients as recipientsTable, users } from "@db/schema/index";
import { seedPendingDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field, User } from "@graffiti/shared/records/rows.ts";
import { createDocumentAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { signSignaturePad } from "../fixtures/signature";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";
import { generateEmailTwoFactorCode } from "../fixtures/two-factor";

test("[DOCUMENT_AUTH]: should grant access when not required", async ({ page }) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const document = await seedPendingDocument(user, team.id, [
    recipientWithAccount,
    "recipientwithoutaccount@graffiti.test",
  ]);

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, document.id),
  });

  const tokens = recipients.map((recipient) => recipient.token);

  for (const token of tokens) {
    await page.goto(`/sign/${token}`);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
  }
});

test("[DOCUMENT_AUTH]: should allow or deny access when required", async ({ page }) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const document = await seedPendingDocument(
    user,
    team.id,
    [recipientWithAccount, "recipientwithoutaccount@graffiti.test"],
    {
      createDocumentOptions: {
        authOptions: createDocumentAuthOptions({
          globalAccessAuth: ["ACCOUNT"],
          globalActionAuth: [],
        }),
      },
    },
  );

  const recipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, document.id),
  });

  // Check that both are denied access.
  for (const recipient of recipients) {
    const { email, token } = recipient;

    await page.goto(`/sign/${token}`);
    await expect(page.getByRole("heading", { name: "Authentication required" })).toBeVisible();
    await expect(page.getByRole("paragraph").first()).toContainText(email);
  }

  await apiSignin({
    page,
    email: recipientWithAccount.email,
  });

  // Check that the one logged in is granted access.
  for (const recipient of recipients) {
    const { email, token } = recipient;

    await page.goto(`/sign/${token}`);

    // Recipient should be granted access.
    if (recipient.email === recipientWithAccount.email) {
      await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
    }

    // Recipient should still be denied.
    if (recipient.email !== recipientWithAccount.email) {
      await expect(page.getByRole("heading", { name: "Authentication required" })).toBeVisible();
      await expect(page.getByRole("paragraph").first()).toContainText(email);
    }
  }
});

test("[DOCUMENT_AUTH]: should open the email code step when 2FA access auth has no authenticator", async ({
  page,
}) => {
  const recipient = await seedTwoFactorAccessDocument(seedTestEmail());

  await page.goto(`/sign/${recipient.token}`);
  await openTwoFactorStep(page, recipient.fields[0]);

  const dialog = page.getByRole("dialog");

  await expect(dialog.getByRole("heading", { name: "Enter verification code" })).toBeVisible();

  // The timer only shows after the email request succeeds.
  await expect(dialog.getByText(/Expires in/)).toBeVisible();

  const code = generateEmailTwoFactorCode({
    envelopeId: recipient.envelopeId,
    email: recipient.email,
  });

  await dialog.getByLabel("2FA code").fill(code);
  await dialog.getByRole("button", { name: "Verify & Complete" }).click();

  await page.waitForURL(`/sign/${recipient.token}/complete`);
});

test("[DOCUMENT_AUTH]: should let a recipient with an authenticator choose the 2FA method", async ({
  page,
}) => {
  const { user: recipientUser } = await seedUser();

  const recipient = await seedTwoFactorAccessDocument(recipientUser);

  await apiSignin({ page, email: recipientUser.email });

  await db
    .update(users)
    .set({
      twoFactorEnabled: true,
    })
    .where(eq(users.id, recipientUser.id));

  await page.goto(`/sign/${recipient.token}`);
  await openTwoFactorStep(page, recipient.fields[0]);

  const dialog = page.getByRole("dialog");

  await expect(dialog.getByRole("heading", { name: "Choose verification method" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Authenticator app/ })).toBeVisible();
});

const seedTwoFactorAccessDocument = async (recipient: User | string) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [recipient],
    fields: [FieldType.SIGNATURE],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: ["TWO_FACTOR_AUTH"],
        globalActionAuth: [],
      }),
    },
  });

  return recipients[0];
};

const openTwoFactorStep = async (page: Page, signatureField: Field) => {
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await signSignaturePad(page);

  await insertSigningFields(page, await waitForSigningCanvas(page), [signatureField]);

  await getCompleteButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
};
