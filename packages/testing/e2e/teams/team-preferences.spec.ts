import { db } from "@db/client";
import { documentMetas, envelopes, teams } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import type { Team, User } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";

import { apiCreateEnvelope, apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: manage document preferences", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/settings/team",
  });

  await page.getByTestId("document-timezone-trigger").click();
  await page.getByRole("option", { name: "Europe/London" }).click();

  await page.getByTestId("document-date-format-trigger").click();
  await page.getByRole("option", { name: "MM/DD/YYYY", exact: true }).click();

  await page.getByTestId("signature-types-trigger").press("ArrowDown");
  await page.getByRole("option", { name: "Draw" }).click();
  await page.getByRole("option", { name: "Upload" }).click();
  await page.keyboard.press("Escape");

  await page.getByRole("switch", { name: "Rejecting a document" }).press("Space");
  await page.getByRole("switch", { name: "Sender’s name" }).press("Space");
  await page.getByRole("switch", { name: "Signing certificate" }).press("Space");

  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();

  const teamSettings = await getTeamSettings(team.id);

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

  expect(documentMeta.typedSignatureEnabled).toEqual(true);
  expect(documentMeta.uploadSignatureEnabled).toEqual(false);
  expect(documentMeta.drawSignatureEnabled).toEqual(false);
  expect(documentMeta.timezone).toEqual("Europe/London");
  expect(documentMeta.dateFormat).toEqual("MM/dd/yyyy");
  expect(documentMeta.allowDocumentRejection).toEqual(false);
});

test("[TEAMS]: manage email preferences", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/settings/team",
  });

  await page.getByRole("textbox", { name: "Reply-to address" }).click();
  await page.getByRole("textbox", { name: "Reply-to address" }).fill("team@example.com");

  await page.getByRole("checkbox", { name: "Email recipients with a signing request" }).uncheck();
  await page
    .getByRole("checkbox", { name: "Email recipients when the document is completed", exact: true })
    .uncheck();
  await page
    .getByRole("checkbox", { name: "Email the owner when the document is completed" })
    .uncheck();

  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();

  const expectedEmailSettings = {
    recipientSigned: true,
    recipientSigningRequest: false,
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
