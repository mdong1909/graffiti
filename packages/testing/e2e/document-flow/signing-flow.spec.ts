import path from "node:path";

import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { documentMetas, envelopes, fields, recipients } from "@graffiti/db/schema";
import { seedPendingDocumentWithFullFields } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";
import { DateTime } from "luxon";

import { apiSignin } from "../fixtures/authentication";
import {
  completeSigning,
  insertSigningFields,
  openSigningPage,
  setupTypedSignature,
} from "../fixtures/envelope-signing";
import { expect, test } from "../fixtures/test";

// Can't use the function in server-only/document due to it indirectly using
// require imports.
const getDocumentByToken = async (token: string) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    with: {
      envelope: true,
    },
  });

  return assertFound(recipient, "recipient").envelope;
};

test("[DOCUMENT_FLOW]: should be able to upload a PDF document", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents`,
  });

  // Upload document.
  const [fileChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .locator("input[type=file]")
      .nth(1)
      .evaluate((e) => {
        if (e instanceof HTMLInputElement) {
          e.click();
        }
      }),
  ]);

  await fileChooser.setFiles(path.join(__dirname, "../../../../assets/example.pdf"));

  // Wait to be redirected to the edit page.
  await page.waitForURL(new RegExp(`/t/${team.url}/documents/envelope_.*`));
});

test("[DOCUMENT_FLOW]: should be able to approve a document", async ({ page }) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: ["user@graffiti.test", "approver@graffiti.test"],
    recipientsCreateOptions: [
      {
        email: "user@graffiti.test",
        role: RecipientRole.SIGNER,
      },
      {
        email: "approver@graffiti.test",
        role: RecipientRole.APPROVER,
      },
    ],
    fields: [FieldType.SIGNATURE],
  });

  for (const recipient of recipients) {
    const { token, fields, role } = recipient;

    const signUrl = `/sign/${token}`;

    const canvas = await openSigningPage(page, signUrl);
    await expect(
      page.getByRole("heading", {
        name: role === RecipientRole.SIGNER ? "Sign Document" : "Approve Document",
      }),
    ).toBeVisible();

    await setupTypedSignature(page);
    await insertSigningFields(page, canvas, fields);

    await page
      .getByRole("button", {
        name: role === RecipientRole.SIGNER ? "Complete" : "Approve",
        exact: true,
      })
      .first()
      .click();
    await page
      .getByRole("button", { name: role === RecipientRole.SIGNER ? "Sign" : "Approve" })
      .click();
    await page.waitForURL(`${signUrl}/complete`);
  }
});

test("[DOCUMENT_FLOW]: should be able to sign a document with custom date", async ({ page }) => {
  const { user, team } = await seedUser();

  const now = DateTime.utc();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
    owner: user,
    recipients: ["user1@example.com"],
    fields: [FieldType.DATE],
  });

  const { token, fields } = recipients[0];
  const [recipientField] = fields;

  const canvas = await openSigningPage(page, `/sign/${token}`);

  await insertSigningFields(page, canvas, [recipientField]);

  await completeSigning(page);

  await page.waitForURL(`/sign/${token}/complete`);
  await expect(page.getByText("Document Signed")).toBeVisible();

  const signedRecipient = recipients.find((recipient) => recipient.email === "user1@example.com");

  const field = await db.query.fields.findFirst({
    where: (table, { and, eq }) =>
      and(eq(table.recipientId, signedRecipient!.id), eq(table.envelopeId, document.id)),
  });

  const insertedDate = DateTime.fromFormat(field?.customText ?? "", "yyyy-MM-dd hh:mm a");

  expect(Math.abs(insertedDate.diff(now).minutes)).toBeLessThanOrEqual(1);

  await expect(async () => {
    // Check if document has been signed
    const { status: completedStatus } = await getDocumentByToken(token);

    expect(completedStatus).toBe(DocumentStatus.COMPLETED);
  }).toPass();
});

test("[DOCUMENT_FLOW]: should prevent out-of-order signing in sequential mode", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
    owner: user,
    recipients: ["user1@example.com", "user2@example.com", "user3@example.com"],
    fields: [FieldType.SIGNATURE],
    recipientsCreateOptions: [{ signingOrder: 1 }, { signingOrder: 2 }, { signingOrder: 3 }],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const pendingRecipient = recipients.find((r) => r.signingOrder === 2);

  await page.goto(`/sign/${pendingRecipient?.token}`);

  await expect(page).toHaveURL(`/sign/${pendingRecipient?.token}/waiting`);

  const activeRecipient = recipients.find((r) => r.signingOrder === 1);

  await page.goto(`/sign/${activeRecipient?.token}`);

  await expect(page).not.toHaveURL(`/sign/${activeRecipient?.token}/waiting`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
});

test("[DOCUMENT_FLOW]: should skip CC recipients in sequential signing order", async ({ page }) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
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

test("[DOCUMENT_FLOW]: should skip unsigned CC recipients in sequential signing order", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
    owner: user,
    recipients: ["signer1@example.com", "cc@example.com", "signer2@example.com"],
    fields: [FieldType.SIGNATURE],
    recipientsCreateOptions: [
      { signingOrder: 1 },
      {
        // Legacy/inconsistent data: a CC recipient that was never marked as signed.
        signingOrder: 2,
        role: RecipientRole.CC,
        signingStatus: SigningStatus.NOT_SIGNED,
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

  // The unsigned CC recipient at order 2 must not block the last signer at order 3.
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

test("[DOCUMENT_FLOW]: signing sends the recipient to the redirect URL of the document", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
    owner: user,
    recipients: ["redirect-signer@example.com"],
    fields: [FieldType.DATE],
  });

  await db
    .update(documentMetas)
    .set({
      redirectUrl: "https://example.com",
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const { token, fields } = recipients[0];

  const canvas = await openSigningPage(page, `/sign/${token}`);
  await insertSigningFields(page, canvas, [fields[0]]);
  await completeSigning(page);

  await page.waitForURL("https://example.com");

  await expect(async () => {
    const { status } = await getDocumentByToken(token);

    expect(status).toBe(DocumentStatus.COMPLETED);
  }).toPass();
});

test("[DOCUMENT_FLOW]: recipients sharing an email each sign only their own fields", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    teamId: team.id,
    owner: user,
    recipients: ["shared@example.com", "shared@example.com"],
    fields: [FieldType.DATE],
  });

  const [first, second] = recipients;

  const firstCanvas = await openSigningPage(page, `/sign/${first.token}`);
  await insertSigningFields(page, firstCanvas, [first.fields[0]]);
  await completeSigning(page);
  await page.waitForURL(`/sign/${first.token}/complete`);

  const fieldsAfterFirst = await db.query.fields.findMany({
    where: eq(fields.envelopeId, document.id),
    columns: {
      recipientId: true,
      inserted: true,
    },
  });

  expect(fieldsAfterFirst).toEqual(
    expect.arrayContaining([
      {
        recipientId: first.id,
        inserted: true,
      },
      {
        recipientId: second.id,
        inserted: false,
      },
    ]),
  );
  expect((await getDocumentByToken(second.token)).status).toBe(DocumentStatus.PENDING);

  const secondCanvas = await openSigningPage(page, `/sign/${second.token}`);
  await insertSigningFields(page, secondCanvas, [second.fields[0]]);
  await completeSigning(page);
  await page.waitForURL(`/sign/${second.token}/complete`);

  await expect(async () => {
    const { status } = await getDocumentByToken(second.token);

    expect(status).toBe(DocumentStatus.COMPLETED);
  }).toPass();
});
