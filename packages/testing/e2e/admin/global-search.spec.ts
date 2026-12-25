import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { customAlphabet } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const nanoid = customAlphabet("1234567890abcdef", 10);

test("[ADMIN][GLOBAL_SEARCH]: a number finds the user and the team with that id", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const { user, team } = await seedUser();

  await apiSignin({ page, email: admin.email, redirectPath: "/admin/stats" });
  await (await openSearch(page)).fill(String(user.id));

  const users = page.getByRole("group", { name: "Admin users" });

  await expect(users.getByRole("option").first()).toContainText(user.email);
  // A real link, so it can open in a new tab.
  await expect(users.getByRole("link").first()).toHaveAttribute("href", `/admin/users/${user.id}`);
  await users.getByRole("option").first().click();
  await page.waitForURL(`/admin/users/${user.id}`);

  await (await openSearch(page)).fill(String(team.id));
  await page
    .getByRole("group", { name: "Admin teams" })
    .getByRole("option")
    .filter({ hasText: team.url })
    .click();
  await page.waitForURL(`/admin/teams/${team.id}`);
});

test("[ADMIN][GLOBAL_SEARCH]: finds another estate's contract by its title and its id", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const { user: sender, team } = await seedUser();
  const document = await seedPendingDocument(sender, team.id, [], {
    createDocumentOptions: { title: `admin-ui-search-${nanoid()}` },
  });

  await apiSignin({ page, email: admin.email, redirectPath: "/admin/stats" });

  const search = await openSearch(page);
  const option = page
    .getByRole("group", { name: "Admin contracts" })
    .getByRole("option")
    .filter({ hasText: document.id });

  await search.fill(document.id);
  await expect(option).toContainText(document.title);
  await search.fill(document.title);
  await option.click();
  await page.waitForURL(`/admin/documents/${document.id}`);
});

test("[ADMIN][GLOBAL_SEARCH]: asks for more than 3 characters unless it is a number", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const adminRequests: Array<string> = [];

  page.on("request", (request) => {
    if (request.url().includes("/api/admin/search")) {
      adminRequests.push(request.url());
    }
  });

  await apiSignin({ page, email: admin.email, redirectPath: "/admin/stats" });

  const search = await openSearch(page);
  // The file search runs for any words, so its answer shows that both have had their turn.
  const fileSearch = page.waitForResponse(
    (response) => response.request().postData()?.includes("fileSearch") ?? false,
  );

  await search.fill("abc");
  await fileSearch;
  expect(adminRequests).toHaveLength(0);

  const adminSearch = page.waitForRequest((request) => request.url().includes("/api/admin/search"));

  await search.fill("7");
  await adminSearch;
});

test("[ADMIN][GLOBAL_SEARCH]: the header searches the list that is open, and a full group links to its list", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const prefix = `viewall-${nanoid()}`;

  for (let i = 0; i < 5; i++) {
    await seedUser({ name: `${prefix}-${i}` });
  }

  const { user: other } = await seedUser({ name: `viewall-other-${nanoid()}` });

  await apiSignin({ page, email: admin.email, redirectPath: "/admin/users" });

  const search = await openSearch(page);

  await search.fill(other.email);
  await search.press("Enter");
  await expect(page.getByText(`Matches for “${other.email}”`)).toBeVisible();
  await expect(page.getByRole("cell", { name: other.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: admin.email })).toHaveCount(0);

  await search.fill(prefix);
  await page.getByRole("option", { name: "View all in admin users" }).click();
  await page.waitForURL((url) => url.searchParams.get("query") === prefix);

  await expect(page.getByText(`Matches for “${prefix}”`)).toBeVisible();
  await expect(page.getByRole("cell", { name: `${prefix}-0` })).toBeVisible();
  await expect(page.getByRole("cell", { name: other.email })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page).toHaveURL("/admin/users");
});

test("[ADMIN][GLOBAL_SEARCH]: a failed search says so instead of finding nothing", async ({
  page,
}) => {
  const { user: admin } = await seedUser();

  await page.route(/api\/admin\/search/, async (route) => {
    await route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
  });

  await apiSignin({ page, email: admin.email, redirectPath: "/admin/stats" });
  await (await openSearch(page)).fill("zzzz-no-such-thing-9x7q");

  await expect(page.getByText("The search didn’t work")).toBeVisible();
  await expect(page.getByText("Nothing matches")).toHaveCount(0);
});
