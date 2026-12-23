import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { clickDropdownMenuItem } from "../fixtures/generic";
import { waitForHydration } from "../fixtures/hydration";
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

  const memberRow = page
    .getByTestId("team-members-list")
    .getByRole("listitem")
    .filter({ hasText: member.email });

  await expect(memberRow).toBeVisible();

  await waitForHydration(page, '[aria-label="Remove Direct Member"]');
  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await expect(page.getByText("1 unsaved change")).toBeVisible();

  // Nothing is written until the page is saved, and saving asks first.
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove and save" }).click();

  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(memberRow).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByTestId("team-members-list").getByRole("listitem").filter({ hasText: owner.email }),
  ).toBeVisible();
  await expect(
    page.getByTestId("team-members-list").getByRole("listitem").filter({ hasText: member.email }),
  ).toHaveCount(0);
});

test("[TEAMS]: member invites", async ({ page }) => {
  const { user } = await seedUser();
  const { user: user2 } = await seedUser();
  const { user: user3 } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/settings/team",
  });

  await page.getByRole("button", { name: "Invite…" }).click();
  await page.getByRole("textbox", { name: "Email address" }).click();
  await page.getByRole("textbox", { name: "Email address" }).fill(user2.email);
  await page.getByRole("button", { name: "Add more" }).click();

  await page.locator(String.raw`input[name="invitations\.1\.email"]`).fill(user3.email);
  await page.getByRole("dialog").getByRole("button", { name: "Invite", exact: true }).click();

  await expect(page.getByText(user2.email)).toBeVisible();
  await expect(page.getByText(user3.email)).toBeVisible();

  const inviteActionBtn = page
    .getByTestId("team-member-invites-list")
    .getByRole("listitem")
    .filter({ hasText: user3.email })
    .getByRole("button");
  await clickDropdownMenuItem(page, inviteActionBtn, "Remove");

  await expect(page.getByText(user3.email)).not.toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: user2.email, redirectPath: "/settings" });
  await page.getByRole("button", { name: "View invites" }).click();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("heading", { name: "Pending invitations" })).toBeHidden();

  await apiSignout({ page });
  await apiSignin({ page, email: user.email, redirectPath: "/settings/team" });

  await expect(page.getByText(user.email)).toBeVisible();
  await expect(page.getByText(user2.email)).toBeVisible();
});
