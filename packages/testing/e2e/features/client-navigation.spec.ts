import { db } from "@db/client";
import { estateMembers } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

const TOOLS = [
  { title: "Files", path: "/files" },
  { title: "Tenders", path: "/tenders" },
  { title: "Vendors", path: "/vendors" },
  { title: "Issues", path: "/issues" },
  { title: "Equipment", path: "/equipment" },
  { title: "People", path: "/people" },
  { title: "Home", path: "/" },
];

/** By its address: a tool's stage, such as alpha, is part of its link's name. */
const openTool = async (page: Page, path: string) =>
  await page.getByTestId("app-sidebar").locator(`a[href="${path}"]`).click();

test("[NAVIGATION]: a tool opens without its loader, with its own title", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email });
  await expect(page).toHaveTitle("Home - Graffiti");

  const loaderRequests: Array<string> = [];
  const paths = new Set(TOOLS.map(({ path }) => path));

  page.on("request", (request) => {
    if (request.method() === "GET" && paths.has(new URL(request.url()).pathname)) {
      loaderRequests.push(request.url());
    }
  });

  for (const { title, path } of TOOLS) {
    await openTool(page, path);
    await expect(page).toHaveTitle(`${title} - Graffiti`);
  }

  expect(loaderRequests).toEqual([]);
});

test("[NAVIGATION]: the other tools' code is downloaded before a click", async ({ page }) => {
  const { user } = await seedUser();
  const issuesCode = page.waitForRequest((request) =>
    /\/issues(\/index\.tsx|-[\w-]+\.js)/.test(decodeURI(request.url())),
  );

  await apiSignin({ page, email: user.email });
  await issuesCode;

  await expect(page).toHaveTitle("Home - Graffiti");
});

test("[NAVIGATION]: following a link after the session ended leads to signing in", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email });
  await page.context().clearCookies();
  await openTool(page, "/files");

  await expect(page).toHaveURL("/signin?returnTo=%2Ffiles");
});

test("[NAVIGATION]: following a link after the membership ended leads to the settings", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email });
  await db.delete(estateMembers).where(eq(estateMembers.userId, user.id));
  await openTool(page, "/files");

  await expect(page).toHaveURL("/settings");
});
