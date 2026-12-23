import { seedNonAdmin } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const RED_PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==",
  "base64",
);

test("[ADMIN][FEEDBACK]: what someone sends from the header, with its file, is read by admins alone", async ({
  page,
  browser,
}) => {
  const { user: sender } = await seedNonAdmin();
  const { user: admin } = await seedUser();
  const message = `The list stays empty ${sender.id}`;

  await apiSignin({ page, email: sender.email, redirectPath: "/esignature" });
  await waitForHydration(page, '[aria-label="Send feedback"]');
  await page.keyboard.press("f");

  const form = page.getByRole("dialog", { name: "Send feedback" });

  await form.getByRole("textbox").fill(message);
  await form.locator('input[type="file"]').setInputFiles({
    name: "empty-list.png",
    mimeType: "image/png",
    buffer: RED_PIXEL,
  });
  await form.getByRole("button", { name: "Send", exact: true }).click();

  await expect(form.getByText("Sent. Thank you.")).toBeVisible();
  await expect(form.getByRole("link", { name: "Open it" })).toHaveCount(0);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();

  await apiSignin({ page: adminPage, email: admin.email, redirectPath: "/admin/feedback" });
  await adminPage.getByRole("link", { name: message }).click();
  await expect(adminPage).toHaveURL(/\/admin\/feedback\/[a-z0-9]{6}$/);
  await expect(adminPage.getByRole("heading", { name: "Files" })).toBeVisible();

  const image = adminPage.getByRole("img", { name: "empty-list.png" });

  await expect
    .poll(async () => await image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBe(1);

  const fileUrl = (await image.getAttribute("src")) ?? "";

  expect((await adminPage.request.get(fileUrl)).status()).toBe(200);
  expect((await page.request.get(fileUrl)).status()).toBe(404);

  await adminContext.close();
});

test("[ADMIN][FEEDBACK]: an admin opens what they sent from the form", async ({ page }) => {
  const { user: admin } = await seedUser();

  await apiSignin({ page, email: admin.email, redirectPath: "/esignature" });
  await waitForHydration(page, '[aria-label="Send feedback"]');
  await page.keyboard.press("f");

  const form = page.getByRole("dialog", { name: "Send feedback" });

  await form.getByRole("textbox").fill("Sent by an admin");
  await form.getByRole("button", { name: "Send", exact: true }).click();
  await form.getByRole("link", { name: "Open it" }).click();

  await expect(page).toHaveURL(/\/admin\/feedback\/[a-z0-9]{6}$/);
  await expect(page.getByText("Sent by an admin")).toBeVisible();
});
