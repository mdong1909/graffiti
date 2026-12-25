import { repoPath } from "@db/seed/repo-path";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[MAP]: an admin imports the map, and a council member's note on it is still there after a reload", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await apiSignin({ page, email: admin.email, redirectPath: "/map" });
  await waitForHydration(page, "main h1");

  await page
    .locator('main input[type="file"]')
    .setInputFiles(repoPath("packages/shared/src/estate-map/example-estate.json"));
  await page.getByRole("button", { name: "Use this map" }).click();
  await expect(page.getByRole("button", { name: "Main pool", exact: true })).toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: council.email, redirectPath: "/map" });
  await waitForHydration(page, "main h1");

  await expect(page.getByRole("button", { name: "Replace map" })).toBeHidden();
  await page.getByRole("button", { name: "Main pool", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("Pump cover is loose");
  await page.getByRole("button", { name: "Add note" }).click();

  const pin = page.getByRole("button", { name: "Pump cover is loose" });

  // The pin shows while it's being typed, and Edit only once it's saved.
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
  await page.reload();
  await expect(pin).toBeVisible();
});
