import { db } from "@graffiti/db/node";
import { teamGlobalSettings } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { eq } from "drizzle-orm";
import { expect, test } from "../fixtures/test";

import { apiSignin } from "../fixtures/authentication";

test.describe.configure({ mode: "parallel" });

const getTeamExpirationPeriod = async (teamGlobalSettingsId: string) => {
  const settings = assertFound(
    await db.query.teamGlobalSettings.findFirst({
      where: eq(teamGlobalSettings.id, teamGlobalSettingsId),
    }),
    "team settings",
  );

  return settings.envelopeExpirationPeriod;
};

test("[ENVELOPE_EXPIRATION]: set custom expiration period for a team", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/reminders`,
  });

  // Wait for the form to load.
  await expect(page.getByTestId("envelope-expiration-mode")).toBeVisible();

  // Change the amount to 2.
  const amountInput = page.getByTestId("envelope-expiration-amount");
  await amountInput.clear();
  await amountInput.fill("2");

  // Find all triggers, the unit picker is the one showing Months/Days/etc.
  // In the duration mode, there's a mode select and a unit select.
  // The unit select is inside the duration row, after the number input.
  // Let's find the select trigger that contains the unit text.
  const unitTrigger = page.getByTestId("envelope-expiration-unit");

  await unitTrigger.click();
  await page.getByRole("option", { name: "Weeks" }).click();

  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your reminder preferences have been updated").first()).toBeVisible();

  // Verify via database.
  expect(await getTeamExpirationPeriod(team.teamGlobalSettingsId)).toEqual({
    unit: "week",
    amount: 2,
  });
});

test("[ENVELOPE_EXPIRATION]: disable expiration for a team", async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/reminders`,
  });

  // Find the mode select (shows "Custom duration") and change to "Never expires".
  const modeTrigger = page.getByTestId("envelope-expiration-mode");
  await expect(modeTrigger).toBeVisible();

  await modeTrigger.click();
  await page.getByRole("option", { name: "Never expires" }).click();

  await page.getByRole("button", { name: "Save changes" }).first().click();
  await expect(page.getByText("Your reminder preferences have been updated").first()).toBeVisible();

  // Verify via database.
  expect(await getTeamExpirationPeriod(team.teamGlobalSettingsId)).toEqual({ disabled: true });
});
