import { db } from "@graffiti/db/node";
import { teams } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";
import type { Page } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { apiSignin } from "../../fixtures/authentication";
import { waitForHydration } from "../../fixtures/hydration";

test("[ADMIN]: update envelope content claims for a team", async ({ page }) => {
  const { user: adminUser } = await seedUser({
    isAdmin: true,
  });

  const { team } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForTeamPage(page);

  await expect(page.getByRole("heading", { level: 1, name: team.name })).toBeVisible();

  const contentCountInput = page.getByLabel("Envelope Content Count", { exact: true });
  const imageCountInput = page.getByLabel("Envelope Content Image Count", { exact: true });

  // Everything is unlimited by default.
  await expect(contentCountInput).toHaveValue("0");
  await expect(imageCountInput).toHaveValue("0");

  await contentCountInput.fill("25");
  await imageCountInput.fill("5");

  // "Update role" buttons also match a non-exact name.
  await page.getByRole("button", { name: "Update", exact: true }).last().click();

  await expect(async () => {
    const teamWithClaim = await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
      with: {
        teamClaim: true,
      },
    });

    const claim = teamWithClaim?.teamClaim;

    if (!claim) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: "Team claim not found" });
    }

    expect(claim.envelopeContentCount).toBe(25);
    expect(claim.envelopeContentImageCount).toBe(5);
  }).toPass({ timeout: 10_000 });

  // The saved values are shown when the page is loaded again.
  await page.reload();

  await waitForTeamPage(page);

  await expect(page.getByLabel("Envelope Content Count", { exact: true })).toHaveValue("25");
  await expect(page.getByLabel("Envelope Content Image Count", { exact: true })).toHaveValue("5");
});

// The page renders on the server, so its buttons show before React can handle a click on them.
const waitForTeamPage = async (page: Page) => {
  await waitForHydration(page, "table button");
};
