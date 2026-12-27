import { db } from "@db/client";
import { users } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { getDevInboxCode, getDevInboxLink } from "../fixtures/dev-inbox";
import { searchMembers } from "../fixtures/members";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const openPeople = async () => {
  const token = nanoid();
  const { user: admin, team } = await seedUser({ name: `${token} Admin` });
  const agent = await seedTeamMember({
    estateId: team.id,
    role: EstateMemberRole.AGENT,
    name: `${token} Agent`,
  });

  return {
    token,
    admin,
    agent,
  };
};

test("[PEOPLE]: an admin renames someone, removes them and turns their account back on", async ({
  page,
}) => {
  const { token, admin, agent } = await openPeople();

  await apiSignin({ page, email: admin.email, redirectPath: "/settings/estate" });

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
  await page.getByRole("option", { name: "Council", exact: true }).click();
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

test("[PEOPLE]: only the member confirms a new sign-in email with the link and current inbox code", async ({
  page,
}) => {
  const { token, admin, agent } = await openPeople();
  const email = `updated-${token.toLowerCase()}@test.graffiti.test`;
  await apiSignin({ page, email: admin.email, redirectPath: "/settings/estate" });
  const members = await searchMembers(page, token);
  await members.getByRole("cell", { name: agent.email }).click();
  await page.getByRole("button", { name: "Change email", exact: true }).click();
  const request = page.getByRole("dialog", { name: "Change email", exact: true });
  await request.getByLabel("New email").fill(email);
  await request.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Request sent", { exact: true })).toBeVisible();
  const currentCode = await getDevInboxCode({ to: agent.email });
  const link = await getDevInboxLink({ to: email, pathIncludes: "/settings?emailChange=" });
  await page.context().clearCookies();
  await page.goto(link);
  await page.getByLabel("Email").fill(agent.email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();
  const confirm = page.getByRole("dialog", { name: "Confirm email change" });
  await expect(confirm.getByText(email, { exact: true })).toBeVisible();
  await confirm.getByLabel(`Code sent to ${agent.email}`).fill(currentCode);
  await confirm.getByRole("button", { name: "Change email" }).click();
  await expect(page).toHaveURL("/settings#profile");
  await expect(confirm).toBeHidden();
  await expect(page.getByText(email, { exact: true }).first()).toBeVisible();
  await page.context().clearCookies();
  await apiSignin({ page, email, redirectPath: "/settings" });
  await page.goto(link);
  await expect(page.getByText("This email change link is unavailable")).toBeVisible();
  await expect(page.getByText(email, { exact: true }).first()).toBeVisible();
});
