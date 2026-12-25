import { db } from "@db/client";
import { teamMembers } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { searchMembers } from "../fixtures/members";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: one bar saves a setting and a member's role together", async ({ page }) => {
  const { user, team } = await seedUser();
  const member = await seedTeamMember({
    teamId: team.id,
    name: "Direct Member",
    role: TeamMemberRole.COUNCIL,
  });

  await apiSignin({ page, email: user.email, redirectPath: "/settings/team" });
  await searchMembers(page, member.email);

  const saveButton = page.getByRole("button", { name: "Save changes" });
  const undoButton = page.getByRole("button", { name: "Undo", exact: true });

  await expect(saveButton).toHaveCount(0);

  const updatedName = `team-${Date.now()}`;
  const nameField = page.getByLabel("Team name");

  await nameField.fill(updatedName);
  await expect(page.getByText("1 unsaved change")).toBeVisible();
  await expect(saveButton).toBeInViewport();

  await undoButton.click();
  await expect(nameField).toHaveValue(team.name);
  await expect(saveButton).toHaveCount(0);

  await nameField.fill(updatedName);
  await page.getByRole("combobox", { name: "Role for Direct Member" }).click();
  await page.getByRole("option", { name: "Agent" }).click();
  await page.getByRole("switch", { name: "Admin: Direct Member" }).press("Space");
  await expect(page.getByText("2 unsaved changes")).toBeVisible();

  // The members are the last thing on the page, and the bar is still there beside them.
  await expect(saveButton).toBeInViewport();
  await saveButton.click();

  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(saveButton).toHaveCount(0);

  await page.reload();
  await expect(nameField).toHaveValue(updatedName);
  expect(await findAccess(team.id, member.id)).toEqual({
    role: TeamMemberRole.AGENT,
    isAdmin: true,
  });
});

test("[TEAMS]: a removal can be taken back before saving, and at the question", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const member = await seedTeamMember({
    teamId: team.id,
    name: "Direct Member",
    role: TeamMemberRole.COUNCIL,
  });

  await apiSignin({ page, email: user.email, redirectPath: "/settings/team" });
  await searchMembers(page, member.email);

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await page.getByRole("button", { name: "Undo removing Direct Member" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByText("1 unsaved change")).toBeVisible();
  expect(await findAccess(team.id, member.id)).toEqual({
    role: TeamMemberRole.COUNCIL,
    isAdmin: false,
  });
});

const findAccess = async (teamId: number, userId: number) =>
  await db.query.teamMembers.findFirst({
    where: and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)),
    columns: {
      role: true,
      isAdmin: true,
    },
  });
