import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../../fixtures/authentication";
import { expect, test } from "../../fixtures/test";

// A full page load draws the teams table on the server, from what the page's loader read. It once read only the user,
// so opening the page by its address answered 500 while clicking through to it worked.
test("[ADMIN][USER_PAGE]: opens by its address, with the user's teams", async ({ page }) => {
  const { user: adminUser, team } = await seedUser();
  const memberUser = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await apiSignin({ page, email: adminUser.email });

  for (const search of ["", "?page=1&perPage=5"]) {
    const response = await page.goto(`/admin/users/${memberUser.id}${search}`);

    expect(response?.status()).toBe(200);
    await expect(page.getByTestId("admin-user-teams-list")).toContainText(team.name);
  }
});
