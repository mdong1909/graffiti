import { db } from "@db/client";
import { users } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { searchMembers } from "../fixtures/members";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const openPeople = async () => {
  const token = nanoid();
  const { user: admin, team } = await seedUser({ name: `${token} Admin` });
  const agent = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.AGENT,
    name: `${token} Agent`,
  });

  return {
    token,
    admin,
    agent,
  };
};

test("[PEOPLE]: an admin finds people by name and by role", async ({ page }) => {
  const { token, admin, agent } = await openPeople();

  await apiSignin({ page, email: admin.email, redirectPath: "/settings/team" });

  const members = await searchMembers(page, token);

  await expect(members.getByRole("cell", { name: admin.email })).toBeVisible();
  await expect(members.getByRole("cell", { name: agent.email })).toBeVisible();
  await expect(members.getByRole("row")).toHaveCount(3);

  // Enter in the box must not save the settings form around it.
  await page.getByLabel("Team name").fill("Not saved");
  await members.getByRole("textbox", { name: "Search members" }).press("Enter");
  await expect(page.getByText("1 unsaved change")).toBeVisible();

  await members.getByRole("button", { name: "Filter members" }).click();
  await page.getByRole("button", { name: "Admin", exact: true }).press("Enter");
  await expect(members.getByRole("cell", { name: agent.email })).toHaveCount(0);
  await expect(members.getByRole("cell", { name: admin.email })).toBeVisible();
});

test("[PEOPLE]: an admin renames someone, removes them and turns their account back on", async ({
  page,
}) => {
  const { token, admin, agent } = await openPeople();

  await apiSignin({ page, email: admin.email, redirectPath: "/settings/team" });

  const members = await searchMembers(page, token);

  await expect(members.getByRole("row")).toHaveCount(3);
  await members.getByRole("cell", { name: agent.email }).click();

  await page.getByRole("button", { name: "Change name" }).click();

  const rename = page.getByRole("dialog", { name: "Change name" });

  await rename.getByRole("textbox", { name: "Name" }).fill(`${token} Renamed`);
  await page.keyboard.press("Enter");
  await expect(rename).toHaveCount(0);
  await expect(members.getByRole("cell", { name: agent.email })).toContainText(`${token} Renamed`);

  await expect(page.getByRole("button", { name: "Disable account" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // A control in the row does its own job, without opening the row.
  await members.getByRole("combobox", { name: `Role for ${token} Renamed` }).click();
  await page.getByRole("option", { name: "Council member" }).click();
  await expect(page.getByText("1 unsaved change")).toBeVisible();
  await members.getByRole("button", { name: `Remove ${token} Renamed` }).click();
  await expect(page.getByRole("button", { name: "Change name" })).toHaveCount(0);

  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove and save" }).click();
  await expect(members.getByRole("row", { name: agent.email })).toContainText("Past member");
  expect(await isBanned(agent.id)).toBe(true);

  await members.getByRole("cell", { name: agent.email }).click();
  await page.getByRole("button", { name: "Enable account" }).click();

  const enable = page.getByRole("dialog", { name: "Enable account" });

  await enable.getByRole("textbox").fill(agent.email);
  await enable.getByRole("button", { name: "Enable account" }).click();
  await expect(members.getByRole("combobox", { name: `Role for ${token} Renamed` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  expect(await isBanned(agent.id)).toBe(false);
});

const isBanned = async (userId: number) =>
  (
    await db.query.users.findFirst({
      where: eq(users.id, userId),
    })
  )?.banned;
