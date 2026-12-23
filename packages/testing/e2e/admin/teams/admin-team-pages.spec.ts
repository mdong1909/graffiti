import { db } from "@db/client";
import { teamMonthlyStats } from "@db/schema/index";
import { seedTeam, seedTeamMember, seedTeamMembers } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { generateDatabaseId, nanoid } from "@graffiti/shared/id.ts";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";

import { apiSignin } from "../../fixtures/authentication";
import { waitForHydration } from "../../fixtures/hydration";
import type { Page } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[ADMIN][TEAM]: the team page lists the team members", async ({ page }) => {
  const { user: adminUser } = await seedUser();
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
  await expect(teamMemberRow(page, member.email)).toBeVisible();
});

test("[ADMIN][TEAM]: removing a member takes them off the table without a reload", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser();
  const { team } = await seedUser();
  const [member] = await seedTeamMembers({
    members: [
      {
        email: `removable-${nanoid()}@test.graffiti.test`,
        name: "Removable Member",
        role: "COUNCIL",
      },
    ],
    teamId: team.id,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await waitForHydration(page, "[data-testid=admin-team-members-list] button");

  const memberRow = teamMemberRow(page, member.email);

  await memberRow.getByRole("button", { name: "Remove" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByRole("button", { name: "End membership" }).click();

  await expect(dialog).not.toBeVisible();
  await expect(memberRow).not.toBeVisible();
});

test("[ADMIN][TEAM]: an unknown team id shows the not-found page", async ({ page }) => {
  const { user: adminUser } = await seedUser();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/teams/999999999",
  });

  await expect(page.getByRole("heading", { name: "Team not found" })).toBeVisible();
});

test("[ADMIN][TEAM_STATS]: the stats page finds a team by id", async ({ page }) => {
  const { user: adminUser } = await seedUser();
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

const teamMemberRow = (page: Page, email: string) =>
  page.getByTestId("admin-team-members-list").getByRole("listitem").filter({ hasText: email });
