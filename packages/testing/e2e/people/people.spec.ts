import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[PEOPLE]: someone is found in the list and in the search, and their page opens from both", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, name: "Bo Findable" });

  await apiSignin({ page, email: user.email, redirectPath: "/people" });
  await waitForHydration(page, "main h1");

  await page.getByRole("link", { name: "Bo Findable" }).click();
  await expect(page).toHaveURL(`/people/${agent.id}`);
  await expect(page.getByRole("heading", { level: 1, name: "Bo Findable" })).toBeVisible();
  await expect(page.getByText("No open issues")).toBeVisible();

  await page.goto("/people");
  await waitForHydration(page, "main h1");
  await page.getByRole("combobox", { name: "Search" }).fill("findable");
  await page.getByRole("option", { name: /Bo Findable/ }).click();
  await expect(page).toHaveURL(`/people/${agent.id}`);
});
