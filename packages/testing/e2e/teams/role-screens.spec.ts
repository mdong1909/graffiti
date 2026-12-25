import { seedPendingDocument } from "@db/seed/documents";
import { seedNonAdmin, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import { showFileDetails } from "../fixtures/documents";
import { findFileEditPath, findFilePath } from "../fixtures/file-paths";
import { openDropdownMenu } from "../fixtures/generic";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const VENDOR = "vendor@test.graffiti.test";

test("[ROLES]: a council member's screens offer reading and nothing else", async ({ page }) => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const document = await seedPendingDocument(owner, team.id, [VENDOR]);

  await apiSignin({
    page,
    email: council.email,
    redirectPath: "/esignature",
  });

  const row = page.locator("tr", { hasText: document.title });

  await expect(row).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload" })).toHaveCount(0);

  // Someone else's signing link would let them sign in that person's place.
  await row.getByRole("button", { name: "Recipients" }).click();
  await expect(page.getByText(VENDOR)).toBeVisible();
  await expect(page.getByRole("button", { name: VENDOR })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await row.getByRole("link").click();
  await expect(page).toHaveURL(await findFilePath(document.id));
  await expect(page.getByRole("heading", { name: document.title })).toBeVisible();
  await showFileDetails(page);
  await expect(page.getByText(VENDOR)).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue draft" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Modify recipients" })).toHaveCount(0);

  await openDropdownMenu(page, page.getByTestId("document-page-view-action-btn"));
  await expect(page.getByRole("menuitem")).toHaveText(["Download", "Audit Logs"]);
});

test("[ROLES]: a council member who opens the editor lands on the document", async ({ page }) => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const document = await seedPendingDocument(owner, team.id, [VENDOR]);

  await apiSignin({ page, email: council.email, redirectPath: null });
  await page.goto(await findFileEditPath(document.id));

  await expect(page).toHaveURL(await findFilePath(document.id));
  await expect(page.getByRole("heading", { name: document.title })).toBeVisible();
});

test("[ROLES]: agents and council members are turned away from the estate's settings and the admin pages", async ({
  page,
}) => {
  for (const role of [TeamMemberRole.AGENT, TeamMemberRole.COUNCIL]) {
    const { user, team } = await seedNonAdmin(role);

    await apiSignin({ page, email: user.email, redirectPath: null });

    for (const path of [
      "/settings/team",
      "/settings/members",
      "/admin/users",
      `/admin/teams/${team.id}`,
    ]) {
      await page.goto(path);
      await expect(page, `${role} ${path}`).not.toHaveURL(/\/(settings|admin)/);
    }
  }
});

test("[ROLES]: an admin opens a person's admin page directly and sees their role and teams", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const { user, team } = await seedNonAdmin(TeamMemberRole.AGENT);

  await apiSignin({ page, email: admin.email, redirectPath: null });

  const response = await page.goto(`/admin/users/${user.id}`);

  expect(response?.status()).toBe(200);
  await expect(page.getByLabel("Name")).toHaveValue(user.name ?? "");
  await expect(page.getByText("Agent").first()).toBeVisible();
  await expect(page.getByRole("link", { name: team.name })).toBeVisible();
});
