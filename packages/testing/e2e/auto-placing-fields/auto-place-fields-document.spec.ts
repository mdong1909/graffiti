import path from "node:path";

import { RecipientRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teamGlobalSettings, teams } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const FIXTURES_DIR = path.join(__dirname, "../../../assets/fixtures/auto-placement");

const SINGLE_PLACEHOLDER_PDF_PATH = path.join(
  FIXTURES_DIR,
  "project-proposal-single-recipient.pdf",
);

const MULTIPLE_PLACEHOLDER_PDF_PATH = path.join(
  FIXTURES_DIR,
  "project-proposal-multiple-fields-and-recipients.pdf",
);

const NO_RECIPIENT_PDF_PATH = path.join(FIXTURES_DIR, "no-recipient-placeholders.pdf");

const INVALID_FIELD_TYPE_PDF_PATH = path.join(FIXTURES_DIR, "invalid-field-type.pdf");

const FIELD_TYPE_ONLY_PDF_PATH = path.join(FIXTURES_DIR, "field-type-only.pdf");

const setTeamDefaultRecipients = async (
  teamId: number,
  defaultRecipients: Array<{ email: string; name: string; role: RecipientRole }>,
) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        teamGlobalSettings: true,
      },
    }),
    "team",
  );

  await db
    .update(teamGlobalSettings)
    .set({
      defaultRecipients,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettings.id));
};

const setupUserAndSignIn = async (page: Page) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents`,
  });

  return { user, team };
};

const uploadPdf = async (page: Page, team: { url: string }, pdfPath: string) => {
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

  await fileChooser.setFiles(pdfPath);

  // Wait for redirect to v2 envelope editor.
  await page.waitForURL(new RegExp(`/t/${team.url}/documents/envelope_.*`));

  // Extract envelope ID from URL.
  const urlParts = page.url().split("/");
  const envelopeId = urlParts.find((part) => part.startsWith("envelope_"));

  if (!envelopeId) {
    throw new Error("Could not extract envelope ID from URL");
  }

  return envelopeId;
};

// Uploading creates the placeholder fields before it answers, so they are there once the editor opens.
const findFields = async (envelopeId: string) =>
  await db.query.fields.findMany({
    where: (table, { eq }) => eq(table.envelopeId, envelopeId),
  });

test.describe("PDF Placeholders with single recipient", () => {
  test("[AUTO_PLACING_FIELDS]: should create placeholder recipients even with default recipients", async ({
    page,
  }) => {
    const { user, team } = await seedUser();

    await setTeamDefaultRecipients(team.id, [
      {
        email: user.email,
        name: user.name || user.email,
        role: RecipientRole.CC,
      },
    ]);

    await apiSignin({
      page,
      email: user.email,
      redirectPath: `/t/${team.url}/documents`,
    });

    const envelopeId = await uploadPdf(page, team, SINGLE_PLACEHOLDER_PDF_PATH);

    await expect(async () => {
      const recipients = await db.query.recipients.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
      });

      const placeholderRecipient = recipients.find(
        (recipient) => recipient.email === "recipient.1@example.com",
      );

      const defaultRecipient = recipients.find((recipient) => recipient.email === user.email);

      expect(placeholderRecipient).toBeDefined();
      expect(defaultRecipient).toBeDefined();

      const fields = await db.query.fields.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
      });

      expect(fields.length).toBeGreaterThan(0);
      expect(fields.every((field) => field.recipientId === placeholderRecipient!.id)).toBe(true);
    }).toPass();
  });

  test("[AUTO_PLACING_FIELDS]: should create the recipient and configured fields from PDF placeholders", async ({
    page,
  }) => {
    const { team } = await setupUserAndSignIn(page);
    const envelopeId = await uploadPdf(page, team, SINGLE_PLACEHOLDER_PDF_PATH);

    await expect(page.getByTestId("signer-email-input").first()).toHaveValue(
      "recipient.1@example.com",
    );
    await expect(page.getByLabel("Name").first()).toHaveValue("Recipient 1");

    // The editor draws fields on a canvas, so they are checked in the database.
    const fields = await findFields(envelopeId);

    expect(fields.map((field) => field.type).sort()).toEqual([
      "EMAIL",
      "NAME",
      "SIGNATURE",
      "TEXT",
    ]);
    expect(fields.find((field) => field.type === "TEXT")?.fieldMeta).toMatchObject({
      required: true,
      textAlign: "right",
    });
  });
});

test.describe("PDF Placeholders with multiple recipients", () => {
  test("[AUTO_PLACING_FIELDS]: should create every recipient and field from PDF placeholders", async ({
    page,
  }) => {
    const { team } = await setupUserAndSignIn(page);
    const envelopeId = await uploadPdf(page, team, MULTIPLE_PLACEHOLDER_PDF_PATH);

    // V2 editor shows recipients on the upload page.
    await expect(page.getByRole("heading", { name: "Recipients" })).toBeVisible();

    await expect(page.getByTestId("signer-email-input").first()).toHaveValue(
      "recipient.1@example.com",
    );

    await expect(page.getByTestId("signer-email-input").nth(1)).toHaveValue(
      "recipient.2@example.com",
    );

    await expect(page.getByTestId("signer-email-input").nth(2)).toHaveValue(
      "recipient.3@example.com",
    );

    // Verify recipients via the database for name validation since the v2 editor
    // only shows the "Name" label on the first recipient row.
    await expect(async () => {
      const recipients = await db.query.recipients.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
        orderBy: (table, { asc }) => asc(table.signingOrder),
      });

      expect(recipients).toHaveLength(3);
      expect(recipients[0].name).toBe("Recipient 1");
      expect(recipients[1].name).toBe("Recipient 2");
      expect(recipients[2].name).toBe("Recipient 3");
    }).toPass();

    const fields = await findFields(envelopeId);

    expect(fields.map((field) => field.type).sort()).toEqual([
      "EMAIL",
      "EMAIL",
      "NAME",
      "NUMBER",
      "SIGNATURE",
      "SIGNATURE",
      "SIGNATURE",
      "TEXT",
    ]);
  });
});

test.describe("PDF Placeholders without recipient identifier", () => {
  test("[AUTO_PLACING_FIELDS]: should skip placeholders without a recipient identifier", async ({
    page,
  }) => {
    const { team } = await setupUserAndSignIn(page);
    const envelopeId = await uploadPdf(page, team, NO_RECIPIENT_PDF_PATH);

    // Placeholders like {{signature}}, {{name}}, {{email}} have no recipient
    // identifier and should be skipped entirely. No fields or auto-created
    // recipients should exist.
    await expect(async () => {
      const fields = await db.query.fields.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
      });

      expect(fields).toHaveLength(0);
    }).toPass();
  });

  test("[AUTO_PLACING_FIELDS]: should skip a bare field type placeholder", async ({ page }) => {
    const { team } = await setupUserAndSignIn(page);
    const envelopeId = await uploadPdf(page, team, FIELD_TYPE_ONLY_PDF_PATH);

    await expect(async () => {
      const fields = await db.query.fields.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
      });

      expect(fields).toHaveLength(0);
    }).toPass();
  });
});

test.describe("PDF Placeholders with invalid field types", () => {
  test("[AUTO_PLACING_FIELDS]: should skip invalid field types and process valid ones", async ({
    page,
  }) => {
    const { team } = await setupUserAndSignIn(page);
    const envelopeId = await uploadPdf(page, team, INVALID_FIELD_TYPE_PDF_PATH);

    // Only the valid placeholders (signature,r1 and email,r2) should create fields.
    // The invalid ones (bogus,r1 and foobar,r2) should be skipped.
    await expect(async () => {
      const fields = await db.query.fields.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
      });

      const fieldTypes = fields.map((f) => f.type).sort();
      expect(fieldTypes).toEqual(["EMAIL", "SIGNATURE"].sort());
    }).toPass();

    // Both valid recipients should still be created.
    await expect(async () => {
      const recipients = await db.query.recipients.findMany({
        where: (table, { eq }) => eq(table.envelopeId, envelopeId),
        orderBy: (table, { asc }) => asc(table.signingOrder),
      });

      expect(recipients).toHaveLength(2);
    }).toPass();
  });
});
