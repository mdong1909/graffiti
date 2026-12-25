import { seedUser } from "@db/seed/users";
import type { Page, Request, Response } from "@playwright/test";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

const CHECK_EVERY = 2 * 60 * 1000;

const isVersionRequest = (request: Request) =>
  request.method() === "POST" && (request.postData() ?? "").includes('"appVersion"');

const isVersionResponse = (response: Response) => isVersionRequest(response.request());

/** `vp dev` has no builds, so this gives its pages and the `appVersion` read the ones a deploy would. */
const serveBuild = async (page: Page, firstBuild: string) => {
  let build = firstBuild;

  await page.route("**/fate", async (route) => {
    if (!isVersionRequest(route.request())) {
      await route.fallback();

      return;
    }

    const response = await route.fetch();
    const body = await response.text();

    expect(body).toContain('"build":null');

    await route.fulfill({
      response,
      body: body.replace('"build":null', `"build":"${build}"`),
    });
  });

  await page.route("**/settings", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback();

      return;
    }

    const response = await route.fetch();
    const html = await response.text();

    await route.fulfill({
      response,
      body: html.replace("<head>", `<head><meta name="void-pages-build" content="${build}">`),
    });
  });

  return {
    deploy: (nextBuild: string) => {
      build = nextBuild;
    },
  };
};

test("[UPDATE_PROMPT]: offers a refresh after a deploy, and again only after the next one", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  const server = await serveBuild(page, "build-1");
  const prompt = page.getByRole("status").filter({ hasText: "A new version is available" });

  await page.clock.install();
  await page.goto("/settings");

  const firstCheck = page.waitForResponse(isVersionResponse);
  await page.clock.runFor(CHECK_EVERY);
  await firstCheck;
  await expect(prompt).toBeHidden();

  server.deploy("build-2");
  await page.clock.runFor(CHECK_EVERY);
  await expect(prompt).toBeVisible();

  await prompt.getByRole("button", { name: "Dismiss" }).click();
  const repeatCheck = page.waitForResponse(isVersionResponse);
  await page.clock.runFor(CHECK_EVERY);
  await repeatCheck;
  await expect(prompt).toBeHidden();

  server.deploy("build-3");
  await page.clock.runFor(CHECK_EVERY);

  const reload = page.waitForEvent("load");
  await prompt.getByRole("button", { name: "Refresh" }).click();
  await reload;

  await expect(page.locator('meta[name="void-pages-build"]')).toHaveAttribute("content", "build-3");
  await expect(prompt).toBeHidden();
});
