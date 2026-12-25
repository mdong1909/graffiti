import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import { searchMembers } from "../fixtures/members";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: can remove a team member", async ({ page }) => {
  const { user: owner, team } = await seedUser();

  const member = await seedTeamMember({
    teamId: team.id,
    name: "Direct Member",
    role: TeamMemberRole.COUNCIL,
  });

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: "/settings/team",
  });

  const members = await searchMembers(page, member.email);
  const memberRow = members.getByRole("row", { name: member.email });

  await expect(memberRow).toBeVisible();

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await expect(page.getByText("1 unsaved change")).toBeVisible();

  // Nothing is written until the page is saved, and saving asks first.
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove and save" }).click();

  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(memberRow).toContainText("Past member");

  await page.reload();
  await searchMembers(page, member.email);
  await expect(memberRow).toContainText("Past member");
  await expect(page.getByRole("button", { name: "Remove Direct Member" })).toHaveCount(0);
});
