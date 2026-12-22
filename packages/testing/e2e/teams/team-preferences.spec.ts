import { DocumentVisibility } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { documentMetas, envelopes, teams } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import type { Team, User } from "@graffiti/db/types";
import { eq } from "drizzle-orm";

import { apiCreateEnvelope, apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: manage document preferences", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/document`,
  });

  await page.getByTestId("document-visibility-trigger").click();
  await page.getByRole("option", { name: "Only managers and above can" }).click();

  await page.getByTestId("document-timezone-trigger").click();
  await page.getByRole("option", { name: "Europe/London" }).click();

  await page.getByTestId("document-date-format-trigger").click();
  await page.getByRole("option", { name: "MM/DD/YYYY", exact: true }).click();

  await page.getByTestId("signature-types-trigger").click();
  await page.getByRole("option", { name: "Draw" }).click();
  await page.getByRole("option", { name: "Upload" }).click();
  await page.keyboard.press("Escape");

  await page.getByTestId("allow-document-rejection-trigger").click();
  await page.getByRole("option", { name: "No", exact: true }).click();

  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your document preferences have been updated").first()).toBeVisible();

  await page.goto(`/t/${team.url}/settings/email`);
  await page.getByTestId("include-sender-details-trigger").click();
  await page.getByRole("option", { name: "No" }).click();
  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your email preferences have been updated").first()).toBeVisible();

  await page.goto(`/t/${team.url}/settings/certificates`);
  await page.getByTestId("include-signing-certificate-trigger").click();
  await page.getByRole("option", { name: "No" }).click();
  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(
    page.getByText("Your certificate preferences have been updated").first(),
  ).toBeVisible();

  const teamSettings = await getTeamSettings(team.id);

  expect(teamSettings.documentVisibility).toEqual(DocumentVisibility.MANAGER_AND_ABOVE);
  expect(teamSettings.documentTimezone).toEqual("Europe/London");
  expect(teamSettings.documentDateFormat).toEqual("MM/dd/yyyy");
  expect(teamSettings.includeSenderDetails).toEqual(false);
  expect(teamSettings.includeSigningCertificate).toEqual(false);
  expect(teamSettings.typedSignatureEnabled).toEqual(true);
  expect(teamSettings.uploadSignatureEnabled).toEqual(false);
  expect(teamSettings.drawSignatureEnabled).toEqual(false);
  expect(teamSettings.allowDocumentRejection).toEqual(false);

  const document = await createTeamDocument(user, team);

  const documentMeta = assertFound(
    await db.query.documentMetas.findFirst({
      where: eq(documentMetas.id, document.documentMetaId),
    }),
    "document meta",
  );

  expect(document.visibility).toEqual(DocumentVisibility.MANAGER_AND_ABOVE);
  expect(documentMeta.typedSignatureEnabled).toEqual(true);
  expect(documentMeta.uploadSignatureEnabled).toEqual(false);
  expect(documentMeta.drawSignatureEnabled).toEqual(false);
  expect(documentMeta.timezone).toEqual("Europe/London");
  expect(documentMeta.dateFormat).toEqual("MM/dd/yyyy");
  expect(documentMeta.allowDocumentRejection).toEqual(false);
});

test("[TEAMS]: manage branding preferences", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/branding`,
  });

  await page.getByTestId("enable-branding").click();
  await page.getByRole("option", { name: "Yes" }).click();
  await page.getByRole("textbox", { name: "Brand Website" }).click();
  await page.getByRole("textbox", { name: "Brand Website" }).fill("https://example.com");
  await page.getByRole("textbox", { name: "Brand Details" }).click();
  await page.getByRole("textbox", { name: "Brand Details" }).fill("BrandDetails");
  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your branding preferences have been updated").first()).toBeVisible();

  const teamSettings = await getTeamSettings(team.id);

  expect(teamSettings.brandingEnabled).toEqual(true);
  expect(teamSettings.brandingUrl).toEqual("https://example.com");
  expect(teamSettings.brandingCompanyDetails).toEqual("BrandDetails");
});

test("[TEAMS]: manage email preferences", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/email`,
  });

  await page.getByRole("textbox", { name: "Reply to email" }).click();
  await page.getByRole("textbox", { name: "Reply to email" }).fill("team@example.com");

  await page.getByRole("checkbox", { name: "Email recipients with a signing request" }).uncheck();
  await page
    .getByRole("checkbox", { name: "Email recipients when the document is completed", exact: true })
    .uncheck();
  await page
    .getByRole("checkbox", { name: "Email the owner when the document is completed" })
    .uncheck();

  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your email preferences have been updated").first()).toBeVisible();

  const expectedEmailSettings = {
    recipientSigned: true,
    recipientSigningRequest: false,
    recipientRemoved: true,
    documentPending: true,
    documentCompleted: false,
    documentDeleted: true,
    ownerRecipientExpired: true,
    ownerDocumentCompleted: false,
    ownerDocumentCreated: true,
  };

  const teamSettings = await getTeamSettings(team.id);

  expect(teamSettings.emailReplyTo).toEqual("team@example.com");
  expect(teamSettings.emailDocumentSettings).toEqual(expectedEmailSettings);

  const document = await createTeamDocument(user, team);

  const documentMeta = assertFound(
    await db.query.documentMetas.findFirst({
      where: eq(documentMetas.id, document.documentMetaId),
    }),
    "document meta",
  );

  expect(documentMeta.emailReplyTo).toEqual("team@example.com");
  expect(documentMeta.emailSettings).toEqual(expectedEmailSettings);
});

const getTeamSettings = async (teamId: number) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        teamGlobalSettings: true,
      },
    }),
    "team",
  );

  return team.teamGlobalSettings;
};

// Creates the document through the app, which applies the team's settings to it, as the upload does.
const createTeamDocument = async (user: User, team: Team) => {
  const api = await apiSignInAs(user, team);
  const { id } = await apiCreateEnvelope(api);

  await api.dispose();

  return assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, id),
    }),
    "envelope",
  );
};
