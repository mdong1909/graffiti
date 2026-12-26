import { seedNonAdmin } from "@db/seed/teams";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  contextOptions: { reducedMotion: "no-preference" },
});

test("pulling down on the Home logo grows a flowering tree", async ({ page }) => {
  const { user } = await seedNonAdmin();
  await apiSignin({ page, email: user.email, redirectPath: "/" });
  await expect(page.locator("[data-pull-ready]")).toBeVisible();
  const origin = await page.locator("[data-pull-ready] h1").evaluate((heading) => {
    const box = heading.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  });
  await pullAndRelease(page, origin);
  await page.getByRole("button", { name: "Plant a tree" }).tap();
  await expect(page.locator("[data-planted]")).toHaveCount(1);
});

test("pulling down in the empty space below a short feed grows a tree", async ({ page }) => {
  const { user } = await seedNonAdmin();
  await apiSignin({ page, email: user.email });
  await expect(page.locator("[data-pull-ready]")).toBeVisible();
  await pullAndRelease(page, { x: 190, y: 475 });
});

test("one continuous pull scrolls the feed back to the top and then grows the tree", async ({
  page,
}) => {
  await apiSignin({ page });
  await expect(page.locator("[data-pull-ready]")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 60));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60);
  await pullAndRelease(page, { x: 190, y: 235 }, 430);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

const pullAndRelease = async (page: Page, origin: { x: number; y: number }, length = 280) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [origin],
  });
  for (let distance = 20; distance <= length; distance += 20) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: origin.x, y: origin.y + distance }],
    });
  }
  await expect(page.locator("[data-bud]").first()).toBeVisible();
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator("[data-tree]")).toHaveCount(0);
};
