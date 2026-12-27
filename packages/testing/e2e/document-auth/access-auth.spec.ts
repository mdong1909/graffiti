import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { createDocumentAuthOptions } from "@graffiti/shared/utils/document-auth.ts";

import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { signSignaturePad } from "../fixtures/signature";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";
import { generateEmailTwoFactorCode } from "../fixtures/two-factor";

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

const seedTwoFactorAccessDocument = async (recipient: string) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    estateId: team.id,
    recipients: [recipient],
    fields: [FieldType.SIGNATURE],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: ["TWO_FACTOR_AUTH"],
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
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign document", exact: true })
    .click();
};
