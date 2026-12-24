import { db } from "@db/client";
import { envelopes, fields as fieldsTable, documentMetas } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import {
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { signSignaturePad } from "../fixtures/signature";
import { expect, test } from "../fixtures/test";

test("[SIGNING_ORDER]: recipients can sign in parallel", async ({ page }) => {
  const { user, team } = await seedUser();
  const { user: firstSigner } = await seedUser();
  const { user: secondSigner } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [firstSigner, secondSigner],
    recipientsCreateOptions: [{ signingOrder: 1 }, { signingOrder: 2 }],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.PARALLEL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  // Test both recipients can sign in parallel
  for (const recipient of recipients) {
    const { token, fields } = recipient;
    const signUrl = `/sign/${token}`;

    await page.goto(signUrl);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    await signSignaturePad(page);

    // Fill in all fields
    await insertSigningFields(page, await waitForSigningCanvas(page), fields);

    // Complete signing
    await getCompleteButton(page).click();

    await expect(page.getByRole("heading", { name: "Are you sure?" })).toBeVisible();

    // Submit and verify completion
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`${signUrl}/complete`);
  }

  // Verify final document and recipient states
  await expect(async () => {
    const updatedDocument = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, document.id),
        with: {
          recipients: {
            orderBy: (recipient, { asc }) => [asc(recipient.signingOrder)],
          },
        },
      }),
      "envelope",
    );

    // Document should be completed since all recipients have signed
    expect(updatedDocument.status).toBe(DocumentStatus.COMPLETED);

    // All recipients should be completed
    for (const recipient of updatedDocument.recipients) {
      expect(recipient.signingStatus).toBe(SigningStatus.SIGNED);
    }
  }).toPass();
});

test("[SIGNING_ORDER]: should skip a CC recipient between two signers", async ({ page }) => {
  const { user, team } = await seedUser();
  const { user: firstSigner } = await seedUser();
  const { user: ccUser } = await seedUser();
  const { user: secondSigner } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [firstSigner, ccUser, secondSigner],
    recipientsCreateOptions: [
      { signingOrder: 1 },
      {
        // CC recipients are created pre-signed, mirroring production behaviour.
        signingOrder: 2,
        role: RecipientRole.CC,
        signingStatus: SigningStatus.SIGNED,
        sendStatus: SendStatus.SENT,
      },
      { signingOrder: 3 },
    ],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const firstRecipient = recipients.find((r) => r.email === firstSigner.email);
  const ccRecipient = recipients.find((r) => r.email === ccUser.email);

  if (!firstRecipient || !ccRecipient) {
    throw new Error("Recipients not found");
  }

  // CC recipients cannot have fields.
  await db.delete(fieldsTable).where(eq(fieldsTable.recipientId, ccRecipient.id));

  const { token, fields } = firstRecipient;

  const signUrl = `/sign/${token}`;

  await page.goto(signUrl);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await signSignaturePad(page);

  // Fill in all fields
  await insertSigningFields(page, await waitForSigningCanvas(page), fields);

  // Complete signing
  await getCompleteButton(page).click();

  await expect(page.getByRole("dialog")).toBeVisible();

  // Submit and verify completion
  await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
  await page.waitForURL(`${signUrl}/complete`);

  // Verify document and recipient states
  const updatedDocument = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        recipients: {
          orderBy: (recipient, { asc }) => [asc(recipient.signingOrder)],
        },
      },
    }),
    "envelope",
  );

  // Document should still be pending as the second signer has not signed
  expect(updatedDocument.status).toBe(DocumentStatus.PENDING);

  // The CC recipient must remain untouched
  const updatedCcRecipient = updatedDocument.recipients[1];
  expect(updatedCcRecipient.email).toBe(ccUser.email);
  expect(updatedCcRecipient.role).toBe(RecipientRole.CC);
  expect(updatedCcRecipient.signingStatus).toBe(SigningStatus.SIGNED);

  // The second signer must remain the next pending recipient
  const updatedSecondRecipient = updatedDocument.recipients[2];
  expect(updatedSecondRecipient.email).toBe(secondSigner.email);
  expect(updatedSecondRecipient.signingOrder).toBe(3);
  expect(updatedSecondRecipient.signingStatus).toBe(SigningStatus.NOT_SIGNED);
});

test("[SIGNING_ORDER]: should complete when a CC recipient is last", async ({ page }) => {
  const { user, team } = await seedUser();
  const { user: firstSigner } = await seedUser();
  const { user: secondSigner } = await seedUser();
  const { user: ccUser } = await seedUser();

  const { recipients, document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [firstSigner, secondSigner, ccUser],
    recipientsCreateOptions: [
      { signingOrder: 1 },
      { signingOrder: 2 },
      {
        // CC recipients are created pre-signed, mirroring production behaviour.
        signingOrder: 3,
        role: RecipientRole.CC,
        signingStatus: SigningStatus.SIGNED,
        sendStatus: SendStatus.SENT,
      },
    ],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const firstRecipient = recipients.find((r) => r.email === firstSigner.email);
  const secondRecipient = recipients.find((r) => r.email === secondSigner.email);
  const ccRecipient = recipients.find((r) => r.email === ccUser.email);

  if (!firstRecipient || !secondRecipient || !ccRecipient) {
    throw new Error("Recipients not found");
  }

  // CC recipients cannot have fields.
  await db.delete(fieldsTable).where(eq(fieldsTable.recipientId, ccRecipient.id));

  // Sign as both signers in order.
  for (const recipient of [firstRecipient, secondRecipient]) {
    const { token, fields } = recipient;

    const signUrl = `/sign/${token}`;

    await page.goto(signUrl);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    await signSignaturePad(page);

    // Fill in all fields
    await insertSigningFields(page, await waitForSigningCanvas(page), fields);

    // Complete signing
    await getCompleteButton(page).click();

    await expect(page.getByRole("dialog")).toBeVisible();

    // Submit and verify completion
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`${signUrl}/complete`);
  }

  // The document completes without any action from the CC recipient.
  await expect
    .poll(
      async () => {
        const finalDocument = assertFound(
          await db.query.envelopes.findFirst({
            where: eq(envelopes.id, document.id),
          }),
          "envelope",
        );

        return finalDocument.status;
      },
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});
