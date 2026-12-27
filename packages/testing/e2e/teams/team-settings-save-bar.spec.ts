import { db } from "@db/client";
import { estateMembers } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { searchMembers } from "../fixtures/members";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: one bar saves a setting and a member's role together", async ({ page }) => {
  const { user, team } = await seedUser();
  const member = await seedTeamMember({
    estateId: team.id,
    name: "Direct Member",
    role: EstateMemberRole.COUNCIL,
  });

  await apiSignin({ page, email: user.email, redirectPath: "/settings/estate" });
  await searchMembers(page, member.email);

  const saveButton = page.getByRole("button", { name: "Save changes" });
  const undoButton = page.getByRole("button", { name: "Undo", exact: true });

  await expect(saveButton).toHaveCount(0);

  const updatedName = `team-${Date.now()}`;
  const nameField = page.getByLabel("Estate name");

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

  // The bar stays in view beside the members, wherever the page is scrolled.
  await expect(saveButton).toBeInViewport();
  await saveButton.click();

  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(saveButton).toHaveCount(0);

  await page.reload();
  await expect(nameField).toHaveValue(updatedName);
  expect(await findAccess(team.id, member.id)).toEqual({
    role: EstateMemberRole.AGENT,
    isAdmin: true,
  });
});

const findAccess = async (estateId: number, userId: number) =>
  await db.query.estateMembers.findFirst({
    where: and(eq(estateMembers.estateId, estateId), eq(estateMembers.userId, userId)),
    columns: {
      role: true,
      isAdmin: true,
    },
  });
