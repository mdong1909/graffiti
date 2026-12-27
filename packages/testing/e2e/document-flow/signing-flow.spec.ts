import { db } from "@db/client";
import { documentMetas, envelopes, fields } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import {
  completeSigning,
  insertSigningFields,
  openSigningPage,
  setupTypedSignature,
} from "../fixtures/envelope-signing";
import { expect, test } from "../fixtures/test";

test("[DOCUMENT_FLOW]: should skip CC recipients in sequential signing order", async ({ page }) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    estateId: team.id,
    owner: user,
    recipients: ["signer1@example.com", "cc@example.com", "signer2@example.com"],
    fields: [FieldType.SIGNATURE],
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

  const firstSigner = recipients.find((r) => r.email === "signer1@example.com");
  const ccRecipient = recipients.find((r) => r.email === "cc@example.com");
  const lastSigner = recipients.find((r) => r.email === "signer2@example.com");

  // CC recipients cannot have fields.
  await db.delete(fields).where(eq(fields.recipientId, ccRecipient!.id));

  // Sequential order is enforced: the last signer must wait while the first signer is pending.
  await page.goto(`/sign/${lastSigner?.token}`);
  await expect(page).toHaveURL(`/sign/${lastSigner?.token}/waiting`);

  // Sign as the first signer.
  const firstSignerCanvas = await openSigningPage(page, `/sign/${firstSigner?.token}`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
  await setupTypedSignature(page);

  const firstSignerField = assertFound(
    await db.query.fields.findFirst({
      where: eq(fields.recipientId, firstSigner!.id),
    }),
    "firstSigner field",
  );

  await insertSigningFields(page, firstSignerCanvas, [firstSignerField]);

  await completeSigning(page);
  await page.waitForURL(`/sign/${firstSigner?.token}/complete`);

  // The CC recipient at order 2 must not block the last signer at order 3.
  const lastSignerCanvas = await openSigningPage(page, `/sign/${lastSigner?.token}`);
  await expect(page).not.toHaveURL(`/sign/${lastSigner?.token}/waiting`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await setupTypedSignature(page);

  const lastSignerField = assertFound(
    await db.query.fields.findFirst({
      where: eq(fields.recipientId, lastSigner!.id),
    }),
    "lastSigner field",
  );

  await insertSigningFields(page, lastSignerCanvas, [lastSignerField]);

  await completeSigning(page);
  await page.waitForURL(`/sign/${lastSigner?.token}/complete`);

  // The document completes without any action from the CC recipient.
  await expect
    .poll(
      async () => {
        const finalDocument = assertFound(
          await db.query.envelopes.findFirst({
            where: eq(envelopes.id, document.id),
          }),
          "final document",
        );

        return finalDocument.status;
      },
      { timeout: 30_000 },
    )
    .toBe(DocumentStatus.COMPLETED);
});
