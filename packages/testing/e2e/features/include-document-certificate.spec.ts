import { db } from "@db/client";
import { documentAuditLogs, envelopes, teamGlobalSettings, teams } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeam } from "@db/seed/teams";
import { assertFound } from "@db/seed/utils";
import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { DocumentStatus, FieldType } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { eq } from "drizzle-orm";

import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { signSignaturePad } from "../fixtures/signature";
import { readEnvelopePdf } from "../fixtures/stored-file";
import { expect, test } from "../fixtures/test";

test.describe("Signing Certificate Tests", () => {
  test("team document with signing certificate enabled should include certificate", async ({
    page,
  }) => {
    const { owner, team } = await seedTeam();

    const { document, recipients } = await seedPendingDocumentWithFullFields({
      owner,
      recipients: ["signer@example.com"],
      fields: [FieldType.SIGNATURE],
      teamId: team.id,
    });

    const teamWithSettings = assertFound(
      await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
        with: {
          teamGlobalSettings: true,
        },
      }),
      "team",
    );

    await db
      .update(teamGlobalSettings)
      .set({
        includeSigningCertificate: true,
      })
      .where(eq(teamGlobalSettings.id, teamWithSettings.teamGlobalSettings.id));

    const recipient = recipients[0];

    const documentData = await readEnvelopePdf(document.id);

    const originalPdf = await PDF.load(documentData);

    // Sign the document
    await page.goto(`/sign/${recipient.token}`);

    await signSignaturePad(page);

    await insertSigningFields(page, await waitForSigningCanvas(page), recipient.fields);

    await getCompleteButton(page).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    await expect(async () => {
      const { status } = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, document.id),
          columns: {
            status: true,
          },
        }),
        "envelope",
      );

      expect(status).toBe(DocumentStatus.COMPLETED);
    }).toPass();

    const completedDocumentData = await readEnvelopePdf(document.id);

    // Load the PDF and check number of pages
    const completedPdf = await PDF.load(completedDocumentData);

    expect(completedPdf.getPageCount()).toBe(originalPdf.getPageCount() + 1); // Original + Certificate

    const history = await db.query.documentAuditLogs.findMany({
      where: eq(documentAuditLogs.envelopeId, document.id),
    });
    const dataOf = (type: string) => history.find((log) => log.type === type)?.data;

    expect(dataOf("DOCUMENT_COMPLETED")).toMatchObject({
      sha256: hashBytes(completedDocumentData),
    });
    expect(dataOf("DOCUMENT_RECIPIENT_COMPLETED")).toMatchObject({
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });
  });

  test("team document with signing certificate disabled should not include certificate", async ({
    page,
  }) => {
    const { owner, team } = await seedTeam();

    const { document, recipients } = await seedPendingDocumentWithFullFields({
      owner,
      recipients: ["signer@example.com"],
      fields: [FieldType.SIGNATURE],
      teamId: team.id,
    });

    const teamWithSettings = assertFound(
      await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
        with: {
          teamGlobalSettings: true,
        },
      }),
      "team",
    );

    await db
      .update(teamGlobalSettings)
      .set({
        includeSigningCertificate: false,
      })
      .where(eq(teamGlobalSettings.id, teamWithSettings.teamGlobalSettings.id));

    const recipient = recipients[0];

    const documentData = await readEnvelopePdf(document.id);

    const originalPdf = await PDF.load(documentData);

    // Sign the document
    await page.goto(`/sign/${recipient.token}`);

    await signSignaturePad(page);

    await insertSigningFields(page, await waitForSigningCanvas(page), recipient.fields);

    await getCompleteButton(page).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    await expect(async () => {
      const { status } = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, document.id),
          columns: {
            status: true,
          },
        }),
        "envelope",
      );

      expect(status).toBe(DocumentStatus.COMPLETED);
    }).toPass();

    const completedDocumentData = await readEnvelopePdf(document.id);

    // Load the PDF and check number of pages
    const completedPdf = await PDF.load(completedDocumentData);

    expect(completedPdf.getPageCount()).toBe(originalPdf.getPageCount());
  });
});
