import { seedNonAdmin } from "@db/seed/teams";

import { apiSignin } from "../fixtures/authentication";
import { getDevInboxRawMessage, waitForDevInboxMessage } from "../fixtures/dev-inbox";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const RED_PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";

test("[FEEDBACK]: what someone sends from the header is emailed with its file", async ({
  page,
}) => {
  const { user } = await seedNonAdmin();

  await apiSignin({ page, email: user.email, redirectPath: "/" });
  await waitForHydration(page, '[aria-label="Send feedback"]');
  await page.keyboard.press("ControlOrMeta+f");

  const form = page.getByRole("dialog", { name: "Send feedback" });

  await form.getByRole("textbox").fill("The list stays empty");
  await form.locator('input[type="file"]').setInputFiles({
    name: "empty-list.png",
    mimeType: "image/png",
    buffer: Buffer.from(RED_PIXEL, "base64"),
  });
  await form.getByRole("button", { name: "Send", exact: true }).click();

  await expect(form.getByText("Sent. Thank you.")).toBeVisible();

  const { id } = await waitForDevInboxMessage({
    to: "mdong185@gmail.com",
    subject: `Bug from ${user.name}`,
    timeoutMs: 25_000,
  });
  const email = await getDevInboxRawMessage(id);

  expect(email).toContain("The list stays empty");
  expect(email).toContain("empty-list.png");
  expect(email.replaceAll(/\s/g, "")).toContain(RED_PIXEL);
  expect(email).toMatch(new RegExp(`^Reply-To:.*${user.email}`, "im"));
});
