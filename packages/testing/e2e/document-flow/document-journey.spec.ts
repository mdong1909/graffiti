import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopeItems, envelopes, fields, fileVersions } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { expectDocumentTotal } from "../fixtures/documents";
import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  getRecipientEmailInputs,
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
    redirectPath: "/esignature",
  });

  await page.getByTestId("document-upload-input").setInputFiles(EXAMPLE_PDF_PATH);
  await page.waitForURL(/\/esignature\/envelope_/);

  const envelopeId = assertFound(/envelope_[a-z0-9]+/.exec(page.url())?.[0], "envelope id");

  await setRecipientEmail(page, 0, signerEmail);
  await setRecipientName(page, 0, "Journey Signer");

  await clickEnvelopeEditorStep(page, "addFields");
  await expect(page.getByText("Selected Recipient")).toBeVisible();
  await placeFieldOnCanvas(page, "Signature", { x: 120, y: 140 });
  await expect(page.getByText("1 Field")).toBeVisible();

  await page.locator('button[title="Send Envelope"]').click();
  await expect(page.getByRole("heading", { name: "Send Document" })).toBeVisible();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.waitForURL((url) => url.pathname.endsWith(`/esignature/${envelopeId}`));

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
  await expect(signerPage.getByText("Everyone has signed")).toBeVisible({ timeout: 30_000 });

  await signerPage.getByRole("button", { name: "Download", exact: true }).click();

  const [download] = await Promise.all([
    signerPage.waitForEvent("download"),
    signerPage.getByRole("button", { name: "Signed", exact: true }).click(),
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

  await page.goto("/esignature?status=COMPLETED");
  await expectDocumentTotal(page, 1);

  await page.goto("/files");
  await waitForHydration(page, "tbody tr");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Ongoing");
  await page.locator("tbody tr").click();
  await expect(page.locator("[data-pdf-content] img").first()).toBeVisible({ timeout: 30_000 });
});

test("[DOCUMENT_FLOW]: the sender can sign their own document right after sending it", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/esignature",
  });

  await page.getByTestId("document-upload-input").setInputFiles(EXAMPLE_PDF_PATH);
  await page.waitForURL(/\/esignature\/envelope_/);

  await clickAddMyselfButton(page);
  await expect(getRecipientEmailInputs(page).first()).toHaveValue(user.email);

  await clickEnvelopeEditorStep(page, "addFields");
  await placeFieldOnCanvas(page, "Signature", { x: 120, y: 140 });
  await expect(page.getByText("1 Field")).toBeVisible();

  await page.locator('button[title="Send Envelope"]').click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.waitForURL(/\/esignature\/envelope_[a-z0-9]+$/);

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
    pathIncludes: `/esignature/${document.id}`,
  });
});
