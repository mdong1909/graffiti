import fs from "node:fs";
import path from "node:path";

import { db } from "@graffiti/db/node";
import { teamClaims, teamGlobalSettings } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";
import { getAppUrl } from "./fixtures/app-url";
import { expect, test } from "./fixtures/test";
import type { Page } from "./fixtures/test";

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "./fixtures/authentication";

test.describe.configure({ mode: "parallel" });

const LOGO_PATH = path.join(__dirname, "../../assets/logo.png");

type MultipartFile = { name: string; mimeType: string; buffer: Buffer };

const enableBrandingAndUpload = async (page: Page) => {
  // Enable custom branding so the file input is no longer disabled.
  await page.getByTestId("enable-branding").click();
  await page.getByRole("option", { name: "Yes" }).click();

  // Upload the logo file through the real multipart route.
  await page.locator('input[type="file"]').setInputFiles(LOGO_PATH);

  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your branding preferences have been updated").first()).toBeVisible();
};

/**
 * POST a logo straight to the team's multipart logo route using the
 * authenticated browser cookies. This bypasses the client-side form validation,
 * which is the only way to exercise the server-side image validation /
 * sanitisation (the route's size and type checks + `optimiseBrandingLogo`) and the entitlement gate.
 */
const postTeamBrandingLogo = async (page: Page, teamId: number, file: MultipartFile | null) => {
  const multipart: Record<string, MultipartFile | string> = {
    teamId: String(teamId),
  };

  if (file) {
    multipart.brandingLogo = file;
  }

  return await page.context().request.post(`${getAppUrl()}/api/branding/logo/team/upload`, {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart,
  });
};

/**
 * Grant the team the custom-branding claim flag.
 */
const grantCustomBranding = async (teamClaimId: string) => {
  await db
    .update(teamClaims)
    .set({
      flags: { allowCustomBranding: true },
    })
    .where(eq(teamClaims.id, teamClaimId));
};

const getTeamBrandingLogo = async (teamGlobalSettingsId: string) => {
  const settings = assertFound(
    await db.query.teamGlobalSettings.findFirst({
      where: eq(teamGlobalSettings.id, teamGlobalSettingsId),
    }),
    "team settings",
  );

  return settings.brandingLogo;
};

test("[BRANDING_LOGO]: uploads a team branding logo via the dedicated route", async ({ page }) => {
  const { user, team } = await seedUser();

  await grantCustomBranding(team.teamClaimId);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/branding`,
  });

  await enableBrandingAndUpload(page);

  expect(await getTeamBrandingLogo(team.teamGlobalSettingsId)).toBeTruthy();

  const logoResponse = await page.request.get(`${getAppUrl()}/api/branding/logo/team/${team.id}`);

  expect(logoResponse.ok()).toBeTruthy();
  expect(logoResponse.headers()["content-type"]).toContain("image/");
});

test("[BRANDING_LOGO]: clears the team branding logo when the user removes it", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await grantCustomBranding(team.teamClaimId);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/branding`,
  });

  await enableBrandingAndUpload(page);

  // Confirm the logo was stored before we clear it.
  expect(await getTeamBrandingLogo(team.teamGlobalSettingsId)).toBeTruthy();

  // Remove the logo and save again.
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Save changes" }).first().click();

  // Clearing the logo persists an empty string via the dedicated route.
  await expect.poll(async () => await getTeamBrandingLogo(team.teamGlobalSettingsId)).toBe("");
});

test("[BRANDING_LOGO]: validates and sanitises the logo on the server", async ({ page }) => {
  const { user, team } = await seedUser();

  await grantCustomBranding(team.teamClaimId);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/branding`,
  });

  // Positive control: a genuine PNG is accepted and stored. This also proves the
  // direct multipart request shape matches what the route expects.
  const validResponse = await postTeamBrandingLogo(page, team.id, {
    name: "logo.png",
    mimeType: "image/png",
    buffer: fs.readFileSync(LOGO_PATH),
  });

  expect(validResponse.ok()).toBeTruthy();

  const logoAfterValid = await getTeamBrandingLogo(team.teamGlobalSettingsId);

  expect(logoAfterValid).toBeTruthy();

  // Bytes that pass the MIME/size allowlist but are not a real image must be
  // rejected by the server (the image re-encode) without changing stored state.
  const invalidResponse = await postTeamBrandingLogo(page, team.id, {
    name: "fake.png",
    mimeType: "image/png",
    buffer: Buffer.from("this is definitely not a valid png"),
  });

  expect(invalidResponse.ok()).toBeFalsy();
  expect(invalidResponse.status()).toBeGreaterThanOrEqual(400);
  expect(invalidResponse.status()).toBeLessThan(500);

  // The previously stored, valid logo is left untouched by the rejected upload.
  expect(await getTeamBrandingLogo(team.teamGlobalSettingsId)).toBe(logoAfterValid);
});
