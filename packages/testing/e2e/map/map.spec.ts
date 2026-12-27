import { db } from "@db/client";
import { categories } from "@db/schema/index";
import { repoPath } from "@db/seed/repo-path";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";

test("[MAP]: an admin adds the map in the settings, and a council member's note on it is still there after a reload", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser();
  await db.insert(categories).values({
    estateId: team.id,
    name: "Pump rooms",
    description: "",
    aliases: ["Hydraulics"],
  });
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  await apiSignin({ page, email: admin.email, redirectPath: "/map" });
  await waitForHydration(page, "main h1");

  const mapLink = page.getByTestId("app-sidebar").getByRole("link", { name: "Map" });

  await expect(mapLink.getByLabel("Locked")).toBeVisible();
  await page.getByRole("link", { name: "Add the map" }).click();
  await page.getByRole("button", { name: "Add map" }).click();
  await page
    .getByRole("dialog")
    .locator('input[type="file"]')
    .setInputFiles(repoPath("packages/shared/src/estate-map/example-estate.json"));
  await page.getByRole("button", { name: "Use this map" }).click();
  await expect(page.getByRole("button", { name: "Replace map" })).toBeVisible();
  await expect(mapLink.getByLabel("Locked")).toBeHidden();

  await mapLink.click();
  await expect(page.getByRole("button", { name: "Main pool", exact: true })).toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: council.email, redirectPath: "/map" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: "Main pool", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("Pump cover is loose");
  await page.getByRole("button", { name: "Add note" }).click();

  const pin = page.getByRole("button", { name: "Pump cover is loose" });

  // The pin shows while it's being typed, and Edit only once it's saved.
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit tags" }).click();
  await page.getByRole("checkbox", { name: "Pump rooms" }).click();
  await expect(page.getByRole("button", { name: "Reset Pump rooms" })).toBeVisible();
  await page.reload();
  await expect(pin).toBeVisible();
  await (await openSearch(page)).fill("Hydraulics");
  await page.getByRole("option", { name: /Pump cover is loose/ }).click();
  await expect(page.getByText("Pump rooms", { exact: true })).toBeVisible();
});
