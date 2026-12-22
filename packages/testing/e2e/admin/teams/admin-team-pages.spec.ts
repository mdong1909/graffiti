import { db } from "@graffiti/db/node";
import { teamMonthlyStats } from "@graffiti/db/schema";
import { seedTeam, seedTeamMember, seedTeamMembers } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { generateDatabaseId, nanoid } from "@graffiti/lib/universal/id";
import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import { expect, test } from "../../fixtures/test";

import { apiSignin } from "../../fixtures/authentication";
import { waitForHydration } from "../../fixtures/hydration";

test.describe.configure({ mode: "parallel" });

test("[ADMIN][TEAM]: the team page lists the team members", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedTeam();
  const member = await seedTeamMember({
    teamId: team.id,
    name: "Listed Member",
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await expect(page.getByRole("heading", { level: 1, name: team.name })).toBeVisible();
  await expect(page.getByRole("row", { name: member.email })).toBeVisible();
});

test("[ADMIN][TEAM]: removing a member takes them off the table without a reload", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();
  const [member] = await seedTeamMembers({
    members: [
      {
        email: `removable-${nanoid()}@test.graffiti.test`,
        name: "Removable Member",
        role: "MEMBER",
      },
    ],
    teamId: team.id,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForHydration(page, "table button");

  const memberRow = page.getByRole("row", { name: member.email });

  await memberRow.getByRole("button", { name: "Remove" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByRole("button", { name: "Remove", exact: true }).click();

  await expect(dialog).not.toBeVisible();
  await expect(memberRow).not.toBeVisible();
});

test("[ADMIN][TEAM]: an unknown team id shows the not-found page", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/teams/999999999",
  });

  await expect(page.getByRole("heading", { name: "Team not found" })).toBeVisible();
});

test("[ADMIN][CLAIMS]: the claims page lists the built-in claims", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/claims",
  });

  await expect(page.getByRole("heading", { name: "Subscription Claims" })).toBeVisible();
  await expect(page.getByRole("row", { name: /^Free\b/ })).toBeVisible();
});

test("[ADMIN][TEAM_STATS]: the stats page finds a team by id", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await db.insert(teamMonthlyStats).values({
    id: generateDatabaseId("team_monthly_stat"),
    teamId: team.id,
    period: currentMonthlyPeriod(),
    documentCount: 3,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/team-stats?query=${team.id}`,
  });

  await expect(page.getByRole("heading", { name: "Team Stats" })).toBeVisible();
  await expect(page.getByRole("row", { name: team.name })).toHaveCount(1);
});
