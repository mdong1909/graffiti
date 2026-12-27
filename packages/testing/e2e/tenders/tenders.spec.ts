import { db } from "@db/client";
import { tenderBids, tenderInvites, tenders } from "@db/schema/index";
import { seedNonAdmin } from "@db/seed/teams";
import { seedTestEmail } from "@db/seed/users";
import { eq, sql } from "drizzle-orm";

import { newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const pdf = (name: string) => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.from(`%PDF-1.7 ${name}`),
});

/** Nobody can move a deadline, so this switches the trigger off, inside a transaction no other test sees. */
const closeTender = async (id: string) => {
  await db.transaction(async (tx) => {
    await tx.execute(sql`ALTER TABLE "Tender" DISABLE TRIGGER "Tender_refuse_change"`);
    await tx
      .update(tenders)
      .set({ closesAt: new Date(Date.now() - 1000) })
      .where(eq(tenders.id, id));
    await tx.execute(sql`ALTER TABLE "Tender" ENABLE TRIGGER "Tender_refuse_change"`);
  });
};

test("[TENDERS]: a vendor's bid stays sealed and replaceable until the deadline, then opens and is fixed", async ({
  page,
  browser,
}) => {
  const { user: agent } = await seedNonAdmin();
  const vendorEmail = seedTestEmail();

  await apiSignin({ page, email: agent.email, redirectPath: "/tenders" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: "New tender" }).click();

  const dialog = page.getByRole("dialog", { name: "New tender" });

  await dialog.getByLabel("Title").fill("Lift maintenance");
  await dialog.getByLabel("What the vendor will do").fill("Service both lifts every month.");
  await dialog.getByLabel("Deadline").fill("2099-01-31T17:00");
  await dialog.getByRole("combobox", { name: "Vendor name" }).fill("Up Example");
  await dialog.getByLabel("Vendor email").fill(vendorEmail);
  await dialog.getByRole("button", { name: "Review tender" }).click();
  const review = page.getByRole("dialog", { name: "Review tender" });
  await expect(review.getByText(vendorEmail)).toBeVisible();
  await review.getByRole("button", { name: "Back to edit" }).click();
  await expect(dialog.getByLabel("Vendor email")).toHaveValue(vendorEmail);
  await dialog.getByRole("button", { name: "Review tender" }).click();
  await review.getByRole("button", { name: "Open tender" }).click();

  const panel = page.getByRole("dialog", { name: "Lift maintenance" });

  await expect(panel.getByText("0 of 1 vendor has bid")).toBeVisible();

  const tile = page.getByRole("article", { name: "Lift maintenance" });

  const link = await getDevInboxLink({ to: vendorEmail, pathIncludes: "/bid/" });
  const vendorContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const vendorPage = await vendorContext.newPage();

  await vendorPage.goto(link);
  await waitForHydration(vendorPage, "h1");
  await expect(vendorPage.getByText("You haven’t sent a bid yet")).toBeVisible();

  await vendorPage.goto(await getDevInboxLink({ to: vendorEmail, pathIncludes: "decline=1" }));
  await waitForHydration(vendorPage, "h1");
  await vendorPage
    .getByRole("dialog", { name: "Decline to bid?" })
    .getByRole("button", { name: "Decline" })
    .click();
  await expect(vendorPage.getByText("You declined to bid")).toBeVisible();

  await page.reload();
  await waitForHydration(page, "main h1");
  await tile.click();
  await expect(panel.getByText("Declined", { exact: true })).toBeVisible();

  await vendorPage.getByLabel("UEN").fill("201912345K");
  await expect(vendorPage.getByText("Registered as UPWARD LIFTS PTE. LTD.")).toBeVisible();
  const firstHash = await vendorPage.locator('input[type="file"]').evaluate(async (input) => {
    const data = new Uint8Array(70_000_000);
    data.set(new TextEncoder().encode("%PDF-1.7"));
    data[data.length - 1] = 42;
    const files = new DataTransfer();
    files.items.add(new File([data], "first.pdf", { type: "application/pdf" }));
    if (input instanceof HTMLInputElement) {
      input.files = files.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");
  });
  await vendorPage.getByRole("button", { name: "Send bid" }).click();
  await expect(vendorPage.getByRole("link", { name: /first\.pdf/ })).toBeVisible({
    timeout: 30_000,
  });
  await expect(vendorPage.getByLabel("Company UEN")).toHaveCount(0);
  const downloaded = await vendorPage
    .getByRole("link", { name: /first\.pdf/ })
    .evaluate(async (link) => {
      const response = await fetch(link.getAttribute("href")!);
      return Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer())),
        (value) => value.toString(16).padStart(2, "0"),
      ).join("");
    });
  expect(downloaded).toBe(firstHash);

  await expect(vendorPage.getByText("Choose replacement")).toHaveCount(0);
  const picker = vendorPage.waitForEvent("filechooser");
  await vendorPage.getByRole("button", { name: "Replace bid" }).click();
  await (await picker).setFiles(pdf("second.pdf"));
  await expect(vendorPage.getByRole("link", { name: /first\.pdf/ })).toBeVisible();
  const company = vendorPage.getByLabel("Company UEN");
  await expect(company).toHaveValue("201912345K");
  await company.fill("533 12345x");
  await expect(vendorPage.getByText(/changes the UEN from 201912345K to 53312345X/)).toBeVisible();
  await vendorPage.getByRole("button", { name: "Remove PDF" }).click();
  await expect(company).toHaveCount(0);
  await vendorPage.locator('input[type="file"]').setInputFiles(pdf("second.pdf"));
  await expect(company).toHaveValue("201912345K");
  await vendorPage.getByRole("button", { name: "Replace bid" }).click();
  await expect(vendorPage.getByRole("link", { name: /second\.pdf/ })).toBeVisible();
  await expect(vendorPage.getByText("first.pdf")).toHaveCount(0);

  const [bid] = await db
    .select({ id: tenderBids.id, tenderId: tenderInvites.tenderId })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .where(eq(tenderInvites.email, vendorEmail));
  const bidPath = `/api/tenders/bids/${bid.id}`;

  await page.reload();
  await waitForHydration(page, "main h1");
  await tile.click();
  await expect(panel.getByRole("button", { name: /Resend Up Example/ })).toHaveCount(0);
  await expect(panel.getByText("Bid sent")).toBeVisible();
  await expect(page.getByText("second.pdf")).toHaveCount(0);
  expect((await page.request.get(bidPath)).status()).toBe(404);

  await closeTender(bid.tenderId);

  const late = await vendorContext.request.post(`/api${new URL(link).pathname}`, {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart: { file: pdf("late.pdf"), uen: "201912345K" },
  });

  expect(late.status()).toBe(403);

  await vendorPage.reload();
  await expect(vendorPage.getByText("This tender has closed.")).toBeVisible();
  await expect(vendorPage.locator('input[type="file"]')).toHaveCount(0);

  await page.reload();
  await waitForHydration(page, "main h1");
  await tile.click();
  await expect(panel.getByText(/second\.pdf/)).toBeVisible();
  await expect(panel.getByText(/UPWARD LIFTS PTE\. LTD\. \(UEN 201912345K\)/)).toBeVisible();

  const opened = await page.request.get(bidPath);

  expect(await opened.text()).toBe("%PDF-1.7 second.pdf");

  const anonymous = await newAnonymousApi();

  expect((await anonymous.get(bidPath)).ok()).toBe(false);

  await vendorContext.close();
});
