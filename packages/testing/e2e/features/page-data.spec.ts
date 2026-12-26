import { seedUser } from "@db/seed/users";
import type { Page } from "@playwright/test";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

const PAGES = [
  { name: "Files", path: "/files", reads: "files" },
  { name: "Map", path: "/map", reads: "estateMap" },
  { name: "Equipment", path: "/equipment", reads: "equipment" },
  { name: "People", path: "/people", reads: "people" },
  { name: "Tenders", path: "/tenders", reads: "tenders" },
  { name: "Settings", path: "/settings", reads: "viewerTeamEmail" },
];

test("[PAGES]: a page asks for its data without waiting for its loader", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email });

  for (const { name, path, reads } of PAGES) {
    await test.step(name, async () => {
      // The loader only answers once the page's data was asked for, so asking after it never opens the page.
      const asked = waitForRead(page, reads);

      await page.route(`**${path}`, async (route) => {
        await asked;
        await route.continue();
      });

      await page.getByTestId("app-sidebar").getByRole("link", { name }).click();
      await expect(page).toHaveURL(path);
    });
  }
});

const waitForRead = async (page: Page, name: string) =>
  await page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/fate" &&
      (request.postData() ?? "").includes(`"name":"${name}"`),
  );
