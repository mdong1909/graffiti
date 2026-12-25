import { seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import { openDocument, showFileDetails } from "../fixtures/documents";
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
    redirectPath: "/files",
  });

  await expect(page.getByRole("article", { name: document.title })).toBeVisible();

  await openDocument(page, document.title);
  await expect(page.getByRole("heading", { name: document.title })).toBeVisible();
  await showFileDetails(page);
  await expect(page.getByText(VENDOR)).toBeVisible();
  // Someone else's signing link would let them sign in that person's place.
  await expect(page.getByRole("button", { name: /copy/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Continue draft" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Modify recipients" })).toHaveCount(0);

  await openDropdownMenu(page, page.getByTestId("document-page-view-action-btn"));
  await expect(page.getByRole("menuitem")).toHaveText(["Download", "Audit Logs"]);
});
