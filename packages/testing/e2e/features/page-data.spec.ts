import { seedFile } from "@db/seed/files";
import { seedUser } from "@db/seed/users";
import type { Page } from "@playwright/test";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration, watchHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const PAGES = [
  { name: "Files", path: "/files", reads: "files" },
  { name: "Map", path: "/map", reads: "estateMap" },
  { name: "Equipment", path: "/equipment", reads: "equipment" },
  { name: "People", path: "/people", reads: "people" },
  { name: "Tenders", path: "/tenders", reads: "tenders" },
  { name: "Vendors", path: "/vendors", reads: "vendors" },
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

test("[PAGES]: a name that looks like markup stays text in the page's data, and the page opens on it", async ({
  page,
}) => {
  const name = "</script><script>window.injected = true</script><!-- \u2028 Lift contract";
  const { user, team } = await seedUser();

  await seedFile({ estateId: team.id, name });
  await apiSignin({ page, email: user.email, redirectPath: null });

  const problems = watchHydration(page);
  const reads: Array<string> = [];

  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/fate") {
      reads.push(request.postData() ?? "");
    }
  });

  const response = await page.goto("/files");
  const pageData = readPageData(await response?.text());

  expect(pageData).toContain("window.injected = true");
  expect(pageData).not.toMatch(/[<>&\u2028\u2029]/);

  await waitForHydration(page, "main h1");
  await expect(page.getByRole("article").filter({ hasText: "window.injected" })).toBeVisible();
  expect(await page.evaluate(() => "injected" in window)).toBe(false);
  expect(problems).toEqual([]);
  expect(reads.filter((body) => body.includes(`"name":"files"`))).toEqual([]);
});

/** What the browser takes as the page's data: everything up to the first closing tag. */
const readPageData = (html = "") =>
  /<script id="__VOID_PAGE_DATA__"[^>]*>(.*?)<\/script>/s.exec(html)?.[1] ?? "";

const waitForRead = async (page: Page, name: string) =>
  await page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/fate" &&
      (request.postData() ?? "").includes(`"name":"${name}"`),
  );
