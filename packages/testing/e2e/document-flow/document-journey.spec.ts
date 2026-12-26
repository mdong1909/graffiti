import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopeItems, envelopes, fields, fileVersions } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Locator } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { startRequest } from "../fixtures/documents";
import {
  addMyselfAsSigner,
  closeManageSigners,
  openManageSigners,
  placeFieldOnCanvas,
  setRecipientEmail,
  setRecipientName,
} from "../fixtures/envelope-editor";
import {
  completeSigning,
  insertSigningFields,
  openSigningPage,
  setupTypedSignature,
} from "../fixtures/envelope-signing";
import { findFilePath, findOpenContractId } from "../fixtures/file-paths";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const EXAMPLE_PDF_PATH = path.join(import.meta.dirname, "../../../../assets/example.pdf");

test("[DOCUMENT_FLOW]: a document goes from upload to a sealed PDF in both inboxes", async ({
  page,
  browser,
}) => {
  test.slow();

  const { user } = await seedUser();
  const signerEmail = seedTestEmail();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/files",
  });

  await startRequest(page, { path: EXAMPLE_PDF_PATH, name: "example" });

  const envelopeId = await findOpenContractId(page.url());

  const requestButton = page.getByRole("button", { name: "Request signatures" });

  // The button says what's still to do.
  await expect(requestButton).toBeDisabled();
  await expect(page.getByText("Add someone who signs")).toBeVisible();

  await openManageSigners(page);
  await setRecipientEmail(page, 0, signerEmail);
  await setRecipientName(page, 0, "Journey Signer");
  await closeManageSigners(page);

  await expect(requestButton).toBeDisabled();
  await expect(page.getByText("Add a signature field for Journey Signer")).toBeVisible();

  await placeFieldOnCanvas(page, "Signature", { x: 120, y: 140 });

  // At once, with the field still on its way to the server.
  await requestButton.click();

  const requestDialog = page.getByRole("dialog", { name: "Request signatures" });

  await expect(requestDialog.getByText("1 field")).toBeVisible();
  await requestDialog.getByLabel("Message (optional)").fill("Please sign by Friday");
  await requestDialog.getByRole("button", { name: "Send", exact: true }).click();
  await page.waitForURL(await findFilePath(envelopeId));

  const sent = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
    },
  });

  expect(sent?.status).toBe(DocumentStatus.PENDING);
  expect(sent?.documentMeta.message).toBe("Please sign by Friday");

  const signingLink = await getDevInboxLink({
    to: signerEmail,
    pathIncludes: "/sign/",
  });

  // The signer has no account: a context of their own, without the sender's session.
  const signerContext = await browser.newContext();
  const signerPage = await signerContext.newPage();
  const canvas = await openSigningPage(signerPage, signingLink);

  const placedFields = await db.query.fields.findMany({
    where: eq(fields.envelopeId, envelopeId),
  });

  expect(placedFields).toHaveLength(1);

  await setupTypedSignature(signerPage);
  await insertSigningFields(signerPage, canvas, placedFields);
  await completeSigning(signerPage);
  await signerPage.waitForURL(/\/sign\/[^/]+\/complete$/);
  await expect(signerPage.getByText("Document Signed")).toBeVisible();
  // The only signer has nobody to wait for.
  await expect(signerPage.getByText("Waiting for others to sign")).toBeHidden();
  await expect(signerPage.getByRole("button", { name: "Download PDF" })).toBeEnabled({
    timeout: 30_000,
  });

  const [download] = await Promise.all([
    signerPage.waitForEvent("download"),
    signerPage.getByRole("button", { name: "Download PDF" }).click(),
  ]);

  const sealedPdf = fs.readFileSync(await download.path());

  expect(sealedPdf.subarray(0, 5).toString()).toBe("%PDF-");
  // A digital signature covers a byte range of the file. The upload has none.
  expect(sealedPdf.includes("/ByteRange")).toBe(true);
  expect(fs.readFileSync(EXAMPLE_PDF_PATH).includes("/ByteRange")).toBe(false);

  await signerContext.close();

  for (const to of [user.email, signerEmail]) {
    await getDevInboxLink({
      to,
      subject: "Signing Complete!",
      pathIncludes: "/",
    });
  }

  await page.goto("/files");
  await waitForHydration(page, "article");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("No end date");
  await page.getByRole("article").click();
  await expect(page.locator("[data-pdf-content] img").first()).toBeVisible({ timeout: 30_000 });
});

test("[DOCUMENT_FLOW]: the sender can sign their own document right after sending it", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/files",
  });

  await startRequest(page, { path: EXAMPLE_PDF_PATH, name: "example" });

  // The notice about the upload is still up, and leaves the button that sends the document in reach.
  await expect(page.getByText("1 file uploaded")).toBeVisible();
  expect(await isUncovered(page.getByRole("button", { name: "Request signatures" }))).toBe(true);
  await addMyselfAsSigner(page);
  await placeFieldOnCanvas(page, "Signature", { x: 120, y: 140 });

  await page.getByRole("button", { name: "Request signatures" }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.waitForURL(/\/files\?file=/);

  await page.getByRole("link", { name: "Sign", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
});

test("[DOCUMENT_FLOW]: a recipient rejects a document and the owner is told why", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const recipientEmail = seedTestEmail();

  const document = await seedPendingDocument(user, team.id, [recipientEmail]);
  const { token } = document.recipients[0];

  await openSigningPage(page, `/sign/${token}`);

  await page.getByRole("button", { name: "Reject Document" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Reason").fill("The amount is wrong");
  await dialog.getByRole("button", { name: "Reject", exact: true }).click();

  await page.waitForURL(`/sign/${token}/rejected`);
  await expect(page.getByRole("heading", { name: "Document Rejected" })).toBeVisible();

  // The signing link no longer opens the document.
  await page.goto(`/sign/${token}`);
  await page.waitForURL(`/sign/${token}/rejected`);

  await expect
    .poll(
      async () =>
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, document.id),
          columns: {
            status: true,
          },
          with: {
            recipients: {
              columns: {
                signingStatus: true,
                rejectionReason: true,
              },
            },
          },
        }),
      { timeout: 30_000 },
    )
    .toEqual({
      status: DocumentStatus.REJECTED,
      recipients: [
        {
          signingStatus: SigningStatus.REJECTED,
          rejectionReason: "The amount is wrong",
        },
      ],
    });

  // The stamped copy stays with the request, so Files keeps showing the upload.
  const versions = await db
    .select({
      kind: fileVersions.kind,
    })
    .from(fileVersions)
    .innerJoin(envelopeItems, eq(envelopeItems.fileId, fileVersions.fileId))
    .where(eq(envelopeItems.envelopeId, document.id));

  expect(versions).toEqual([{ kind: "UPLOADED" }]);

  await getDevInboxLink({
    to: user.email,
    subject: "Rejected by",
    pathIncludes: await findFilePath(document.id),
  });
});

const isUncovered = async (button: Locator) =>
  await button.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();

    return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });
