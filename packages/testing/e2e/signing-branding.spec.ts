import { FieldType } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teamGlobalSettings } from "@graffiti/db/schema";
import { seedPendingDocumentWithFullFields } from "@graffiti/db/seed/documents";
import { SEED_BRANDING_LOGO_KEY } from "@graffiti/db/seed/storage-objects";
import { seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";

import { expect, test } from "./fixtures/test";
import type { Page } from "./fixtures/test";

const BRANDING_URL = "https://brand.example/signing?source=documenso";

// The object has to exist in local R2 under this key; see the P2-D section of docs/decisions.md.

const enableTeamBranding = async ({
  teamGlobalSettingsId,
  brandingUrl = BRANDING_URL,
}: {
  teamGlobalSettingsId: string;
  brandingUrl?: string;
}) => {
  await db
    .update(teamGlobalSettings)
    .set({
      brandingEnabled: true,
      brandingLogo: SEED_BRANDING_LOGO_KEY,
      brandingUrl,
    })
    .where(eq(teamGlobalSettings.id, teamGlobalSettingsId));
};

/**
 * On signing surfaces the custom branding logo must render as a plain image.
 * It must not be wrapped in any link, and the Brand Website must never appear
 * as a link on these pages.
 */
const expectPlainBrandingLogo = async (page: Page, logoName: string) => {
  const logo = page.getByRole("img", { name: logoName });

  await expect(logo).toBeVisible();

  // The custom logo must not be wrapped in a link.
  await expect(page.getByRole("link", { name: logoName })).toHaveCount(0);

  // The Brand Website must never be rendered as a link on signing pages.
  await expect(page.locator(`a[href="${BRANDING_URL}"]`)).toHaveCount(0);
};

test("[SIGNING_BRANDING]: signing renders custom logo as a plain image", async ({ page }) => {
  const { user, team } = await seedUser();

  await enableTeamBranding({
    teamGlobalSettingsId: team.teamGlobalSettingsId,
  });

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: ["branding-signer@test.graffiti.test"],
    fields: [FieldType.SIGNATURE],
  });

  await page.goto(`/sign/${recipients[0].token}`);
  await expectPlainBrandingLogo(page, `${team.name}'s Logo`);
});

test("[SIGNING_BRANDING]: signing keeps internal link for the Graffiti fallback logo", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: ["fallback-signer@test.graffiti.test"],
    fields: [FieldType.SIGNATURE],
  });

  await page.goto(`/sign/${recipients[0].token}`);

  const fallbackLogoLink = page.locator('a[href="/"]').first();

  await expect(fallbackLogoLink).toBeVisible();
});

test("[SIGNING_BRANDING]: custom logo renders when branding is enabled and is hidden when disabled", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await enableTeamBranding({
    teamGlobalSettingsId: team.teamGlobalSettingsId,
  });

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: ["enabled-disabled-branding-signer@test.graffiti.test"],
    fields: [FieldType.SIGNATURE],
  });

  // Branding enabled → the custom logo is rendered on the signing page.
  await page.goto(`/sign/${recipients[0].token}`);
  await expectPlainBrandingLogo(page, `${team.name}'s Logo`);

  // Disable branding while keeping the stored logo.
  await db
    .update(teamGlobalSettings)
    .set({
      brandingEnabled: false,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));

  // Branding disabled → the custom logo is gone and the Graffiti fallback
  // (an internal link to "/") is shown instead.
  await page.goto(`/sign/${recipients[0].token}`);

  await expect(page.getByRole("img", { name: `${team.name}'s Logo` })).toHaveCount(0);
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
});
