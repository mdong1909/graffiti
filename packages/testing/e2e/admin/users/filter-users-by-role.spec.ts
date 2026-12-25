import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { customAlphabet } from "nanoid";

import { apiSignin } from "../../fixtures/authentication";
import { openSearch } from "../../fixtures/search";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const nanoid = customAlphabet("1234567890abcdef", 12);

const seedAdminAndMember = async () => {
  const token = nanoid();

  const { user: adminUser, team } = await seedUser({
    name: `${token} Admin`,
  });

  const memberUser = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.AGENT,
    name: `${token} Member`,
  });

  return { token, adminUser, memberUser };
};

test("[ADMIN][FILTER_USERS]: filtering by admins only lists admins", async ({ page }) => {
  const { token, adminUser, memberUser } = await seedAdminAndMember();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  const search = await openSearch(page);

  await search.fill(token);
  await search.press("Enter");
  await expect(page.getByText(`Matches for “${token}”`)).toBeVisible();

  await expect(page.getByRole("cell", { name: adminUser.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: memberUser.email })).toBeVisible();

  await page.getByRole("combobox", { name: "Filter by role" }).click();
  await page.getByRole("option", { name: "Admin" }).click();

  await expect(page).toHaveURL(/role=ADMIN/);
  await expect(page.getByRole("cell", { name: adminUser.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: memberUser.email })).not.toBeVisible();

  await page.getByRole("combobox", { name: "Filter by role" }).click();
  await page.getByRole("option", { name: "All users" }).click();

  await expect(page).not.toHaveURL(/role=/);
  await expect(page.getByRole("cell", { name: adminUser.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: memberUser.email })).toBeVisible();
});

test("[ADMIN][FILTER_USERS]: malformed filter params fall back to defaults instead of erroring", async ({
  page,
}) => {
  const { token, adminUser, memberUser } = await seedAdminAndMember();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/users?query=${token}&role=USER&page=0&perPage=500`,
  });

  await expect(page.getByRole("combobox", { name: "Filter by role" })).toHaveValue("All users");
  await expect(page.getByText(`Matches for “${token}”`)).toBeVisible();

  await expect(page.getByRole("cell", { name: adminUser.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: memberUser.email })).toBeVisible();
});
