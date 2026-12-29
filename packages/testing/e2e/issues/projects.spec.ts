import { db } from "@db/client";
import { vendors } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EstateMemberRole, SuggestionStatus } from "@graffiti/shared/records/enums.ts";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[PROJECTS]: a vendor put on a project reads its issues, and none of the others", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser();
  const [vendor] = await db
    .insert(vendors)
    .values({
      estateId: team.id,
      name: "Example Painters",
      status: SuggestionStatus.APPROVED,
    })
    .returning({
      id: vendors.id,
    });
  const { id: vendorId } = assertFound(vendor, "vendor");
  const painter = await seedTeamMember({
    estateId: team.id,
    role: EstateMemberRole.CONTRACTOR,
    vendorId,
  });

  await apiSignin({ page, email: admin.email, redirectPath: "/issues" });
  await waitForHydration(page, "main h1");

  const newIssue = page.getByRole("textbox", { name: /New issue/ });

  await newIssue.fill("Talk about the fees");
  await newIssue.press("Enter");
  await expect(page.getByText("Talk about the fees")).toBeVisible();

  await page.getByRole("button", { name: "Showing: All issues" }).click();
  await page.getByRole("menuitem", { name: "New project…" }).click();

  const form = page.getByRole("dialog", { name: "New project" });

  await form.getByRole("textbox", { name: "Name" }).fill("Repainting");
  await form.getByRole("checkbox", { name: "Example Painters" }).check();
  await form.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText("Example Painters can see every issue here")).toBeVisible();
  await expect(page.getByText("Talk about the fees")).toHaveCount(0);

  await newIssue.fill("Weekly updates");
  await newIssue.press("Enter");
  await expect(page.getByText("Weekly updates")).toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: painter.email, redirectPath: "/issues" });
  await expect(page.getByText("Weekly updates")).toBeVisible();
  await expect(page.getByText("Talk about the fees")).toHaveCount(0);
});
