import { db } from "@graffiti/db/node";
import { teamMonthlyStats, users } from "@graffiti/db/schema";
import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import { and, eq } from "drizzle-orm";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

import { waitForHydration } from "../fixtures/hydration";

const getEmailReports = async (teamId: number) => {
  const stat = await db.query.teamMonthlyStats.findFirst({
    where: and(
      eq(teamMonthlyStats.teamId, teamId),
      eq(teamMonthlyStats.period, currentMonthlyPeriod()),
    ),
    columns: {
      emailReports: true,
    },
  });

  return stat?.emailReports ?? 0;
};

const getUserDisabled = async (userId: number) => {
  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, userId),
    }),
    "user",
  );

  return user.banned === true;
};

/**
 * Clicking the SSR rendered button before hydration is a no-op.
 */
const reportSender = async (page: Page, token: string) => {
  await page.goto(`/report/${token}`);

  await waitForHydration(page, "button");

  await page.getByRole("button", { name: "Report sender" }).click();
  await expect(page.getByRole("heading", { name: "Sender reported" })).toBeVisible();
};

test("[REPORT_SENDER]: only reports the sender after the button is clicked", async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ["recipient@graffiti.test"]);
  const token = document.recipients[0].token;

  expect(await getEmailReports(team.id)).toBe(0);

  await page.goto(`/report/${token}`);

  // Visiting the page (GET) must not register a report.
  await expect(page.getByRole("heading", { name: "Report this sender?" })).toBeVisible();
  expect(await getEmailReports(team.id)).toBe(0);

  await reportSender(page, token);

  expect(await getEmailReports(team.id)).toBe(1);
});

test("[REPORT_SENDER]: does not double count within the rate limit window", async ({ page }) => {
  test.skip(process.env.DANGEROUS_BYPASS_RATE_LIMITS === "true", "Rate limits are bypassed");

  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ["recipient@graffiti.test"]);
  const token = document.recipients[0].token;

  await reportSender(page, token);
  await reportSender(page, token);

  expect(await getEmailReports(team.id)).toBe(1);
});

test("[REPORT_SENDER]: does not disable a reported sender", async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ["recipient@graffiti.test"]);
  const token = document.recipients[0].token;

  await reportSender(page, token);

  expect(await getUserDisabled(user.id)).toBe(false);

  await page.goto(`/sign/${token}`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();
});

test("[REPORT_SENDER]: returns 404 for an invalid token", async ({ page }) => {
  const response = await page.goto("/report/not-a-real-token");

  expect(response?.status()).toBe(404);
});
