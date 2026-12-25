import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[ISSUES]: a council member opens one and updates it with a photo, and it's still there after a reload", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const agent = await seedTeamMember({
    teamId: team.id,
    name: "Agent Example",
    role: TeamMemberRole.AGENT,
  });
  const council = await seedTeamMember({
    teamId: team.id,
    name: "Council Example",
    role: TeamMemberRole.COUNCIL,
  });

  await apiSignin({ page, email: council.email, redirectPath: "/issues" });
  await waitForHydration(page, "main h1");

  await page.getByRole("textbox", { name: "New issue" }).fill("Fix the pool gate");
  await expect(page.getByText(`Goes to ${admin.name}`)).toBeVisible();
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /Fix the pool gate/ })
    .last()
    .click();

  const issue = page.getByRole("article", { name: "Fix the pool gate" });

  await issue.locator('input[type="file"]').setInputFiles({
    name: "Gate hinge.png",
    mimeType: "image/png",
    buffer: await page.screenshot(),
  });
  await issue.getByRole("textbox", { name: "Update" }).fill("The hinge broke this morning");
  await issue.getByRole("button", { name: "Post update" }).click();
  await expect(issue.getByRole("img", { name: "Gate hinge" })).toBeVisible();

  await issue.getByRole("button", { name: "Status: To do" }).click();
  await page.getByRole("menuitem", { name: "In progress" }).click();
  await issue.getByRole("button", { name: `Owner: ${admin.name}` }).click();
  await page.getByRole("menuitem", { name: agent.name ?? "" }).click();
  await expect(issue.getByText("Council Example started on it")).toBeVisible();

  await page.goto("/issues?issue=1");

  await expect(issue.getByText("The hinge broke this morning")).toBeVisible();
  await expect(issue.getByRole("button", { name: "Status: In progress" })).toBeVisible();
  await expect(issue.getByRole("button", { name: `Owner: ${agent.name}` })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: /Fix the pool gate.*updated it/ }).click();
  await expect(page).toHaveURL(/\/issues\?issue=1/);
  await expect(issue).toBeVisible();
});

test("[ISSUES]: issues opened at once each get a number of their own", async ({ page }) => {
  const { user: admin } = await seedUser();
  const titles = ["Gate", "Lift", "Pool", "Lobby", "Drain", "Barrier"];

  await apiSignin({ page, email: admin.email, redirectPath: "/issues" });

  const opened = await Promise.all(
    titles.map(
      async (title) =>
        await callFate(page, {
          kind: "mutation",
          name: "issue.create",
          input: { title },
          select: ["number"],
        }),
    ),
  );
  const numbers = opened.map((result) => result.ok && result.data);

  expect(numbers).toHaveLength(titles.length);
  expect(numbers).toEqual(
    expect.arrayContaining([1, 2, 3, 4, 5, 6].map((number) => expect.objectContaining({ number }))),
  );
});
