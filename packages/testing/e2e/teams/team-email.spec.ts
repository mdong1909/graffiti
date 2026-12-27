import { db } from "@db/client";
import { estateEmails } from "@db/schema/index";
import { seedTeamEmailVerification } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test("[TEAMS]: send team email request", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    password: "password",
    redirectPath: "/settings/estate",
  });

  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByPlaceholder("eg. Legal").click();
  await page.getByPlaceholder("eg. Legal").fill("test@test.graffiti.test");
  await page.getByPlaceholder("example@example.com").click();
  await page.getByPlaceholder("example@example.com").fill("test@test.graffiti.test");
  await page.getByRole("dialog").getByRole("button", { name: "Add" }).click();

  await expect(
    page.getByTestId("team-email-status").getByText("Awaiting email confirmation"),
  ).toBeVisible();
});

test("[TEAMS]: accept team email request", async ({ page }) => {
  const { team } = await seedUser();

  const teamEmailVerification = await seedTeamEmailVerification({
    email: `team-email-verification--${team.url}@test.graffiti.test`,
    estateId: team.id,
  });

  const getTeamEmail = async () =>
    await db.query.estateEmails.findFirst({
      where: eq(estateEmails.estateId, team.id),
    });

  expect(await getTeamEmail()).toBeUndefined();

  await page.goto(`${getAppUrl()}/team/verify/email/${teamEmailVerification.token}`);

  // Visiting the page (GET) must not verify the team email. An automated email link
  // scanner or prefetcher must not be able to complete the verification.
  await expect(page.getByRole("heading", { name: "Verify estate email" })).toBeVisible();
  expect(await getTeamEmail()).toBeUndefined();

  await page.getByRole("button", { name: "Verify email" }).click();

  await expect(page.getByRole("heading", { name: "Estate email verified!" })).toBeVisible();

  expect(await getTeamEmail()).toBeDefined();
});
