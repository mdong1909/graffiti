import { readFile } from "node:fs/promises";
import path from "node:path";

import { db } from "@db/client";
import { tenderBids, tenderInvites, tenders } from "@db/schema/index";
import { insertSeedTeam } from "@db/seed/insert-team";
import { insertSeedUser } from "@db/seed/insert-user";
import { seedTeamMembers } from "@db/seed/teams";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Page } from "@playwright/test";
import { eq, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import { nanoid } from "nanoid";

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "../e2e/fixtures/authentication";
import { getDevInboxHtml, getDevInboxLink } from "../e2e/fixtures/dev-inbox";
import { REPO_DIR } from "../e2e/fixtures/dev-server";
import { expect, test } from "../e2e/fixtures/test";
import { createShoot, showEmail } from "./capture";

const shoot = createShoot("tender");

// The estate's time zone, or the deadline typed here isn't the one the pictures show.
test.use({ timezoneId: "Asia/Singapore" });

const TITLE = "Lift maintenance for Blocks A to C";
const WORK = [
  "Service all six passenger lifts every month, and answer a breakdown within two hours, day or night.",
  "",
  "Send one PDF with your yearly price, what it leaves out, and two estates you look after now.",
].join("\n");

const UPWARD = { name: "Upward Lifts", email: "bids@upward-lifts.example" };
const SHAFT = { name: "Shaft & Sons", email: "office@shaft-and-sons.example" };
const LEVEL = {
  name: "Level Best Elevators",
  email: "tenders@level-best.example",
};
const GOING_UP = { name: "Going Up & Co", email: "hello@going-up.example" };

// Start the app with `ACRA_REGISTER_URL` set to the test register's address (`e2e/fixtures/dev-server.ts`), and
// `e2e/fixtures/oidc-provider.ts` running to answer it: the real register doesn't have these companies.
test("tender", async ({ page, browser }) => {
  const id = nanoid(8).toLowerCase();
  const agent = await insertSeedUser({
    name: "Namey McFakerson",
    email: `namey-${id}@test.graffiti.test`,
    password: "password",
  });
  const estate = await insertSeedTeam({
    ownerUserId: agent.id,
    name: "Harbour View",
    url: `harbour-${id}`,
  });
  const [council] = await seedTeamMembers({
    estateId: estate.id,
    members: [
      {
        name: "Madeup Tan",
        email: `madeup-${id}@test.graffiti.test`,
        role: EstateMemberRole.COUNCIL,
      },
    ],
  });

  await apiSignin({ page, email: agent.email, redirectPath: "/tenders" });
  await expect(page.getByText("No tenders yet")).toBeVisible();
  await shoot(page, "list-empty");

  await page.getByRole("button", { name: "New tender" }).click();

  const dialog = page.getByRole("dialog", { name: "New tender" });

  await expect(dialog).toBeVisible();
  await shoot(page, "new-tender");

  await dialog.getByLabel("Title").fill(TITLE);
  await dialog.getByLabel("What the vendor will do").fill(WORK);
  await dialog
    .getByLabel("Deadline")
    .fill(DateTime.now().plus({ weeks: 3 }).toFormat("yyyy-MM-dd'T'17:00"));
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "vendors.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      [
        "Company,Email",
        ...[UPWARD, LEVEL, SHAFT].map(({ name, email }) => `${name},${email}`),
      ].join("\n"),
    ),
  });
  await expect(dialog.getByLabel("Vendor email").nth(2)).toHaveValue(SHAFT.email);
  await shoot(page, "new-tender-filled");

  await dialog.getByRole("button", { name: "Review tender" }).click();
  const review = page.getByRole("dialog", { name: "Review tender" });
  await expect(review.getByText(SHAFT.email)).toBeVisible();
  await shoot(page, "review-tender");
  await review.getByRole("button", { name: "Open tender" }).click();
  await expect(page.getByRole("dialog").getByText(LEVEL.email)).toBeVisible();
  await expect(dialog).toBeHidden();
  await shoot(page, "tender-opened");

  const [{ id: tenderId }] = await db
    .select({
      id: tenders.id,
    })
    .from(tenders)
    .where(eq(tenders.estateId, estate.id));
  const tenderPath = `/tenders?tender=${tenderId}`;
  const panel = page.getByRole("dialog", { name: TITLE });

  await page.getByRole("button", { name: "Invite vendors" }).click();

  const inviting = page.getByRole("dialog", { name: "Invite vendors" });

  await inviting.getByLabel("Vendor name").fill(GOING_UP.name);
  await inviting.getByLabel("Vendor email").fill(GOING_UP.email);
  await shoot(page, "invite-vendors");
  await inviting.getByRole("button", { name: "Send invites" }).click();
  await expect(panel.getByText(GOING_UP.email)).toBeVisible();
  await expect(inviting).toBeHidden();

  const vendorContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const vendor = await vendorContext.newPage();
  const findLink = async (email: string, pathIncludes = "/bid/") =>
    await getDevInboxLink({ to: email, subject: TITLE, pathIncludes });
  const upwardLink = await findLink(UPWARD.email);

  await showEmail(vendor, await getDevInboxHtml({ to: UPWARD.email, subject: TITLE }));
  await shoot(vendor, "invite-email");

  await vendor.goto(upwardLink);
  await waitUntilHydrated(vendor);
  await expect(vendor.getByText("You haven’t sent a bid yet")).toBeVisible();
  await shoot(vendor, "bid-page");

  await vendor.goto(await findLink(SHAFT.email, "decline=1"));
  await waitUntilHydrated(vendor);
  await expect(vendor.getByRole("dialog", { name: "Decline to bid?" })).toBeVisible();
  await shoot(vendor, "decline");
  await vendor.getByRole("dialog").getByRole("button", { name: "Decline" }).click();
  await expect(vendor.getByText("You declined to bid")).toBeVisible();
  await expect(vendor.getByRole("dialog")).toBeHidden();
  await shoot(vendor, "declined");

  await vendor.goto(upwardLink);
  await waitUntilHydrated(vendor);
  await vendor.getByLabel("UEN").fill("201912345K");
  await expect(vendor.getByText("Registered as UPWARD LIFTS PTE. LTD.")).toBeVisible();
  await shoot(vendor, "bid-uen");
  await vendor.locator('input[type="file"]').setInputFiles({
    name: "Upward quotation.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("not a PDF"),
  });
  await expect(vendor.getByText("Only PDFs can be sent", { exact: true })).toBeVisible();
  await shoot(vendor, "bid-refused");

  await vendor.reload();
  await waitUntilHydrated(vendor);
  await vendor.getByLabel("UEN").fill("201912345K");
  await vendor
    .locator('input[type="file"]')
    .setInputFiles([await pdf("Upward quotation.pdf"), await pdf("References.pdf")]);
  await expect(vendor.getByRole("button", { name: "Send bid" })).toBeVisible();
  await expect(vendor.getByText(/submit this PDF with UEN/)).toBeVisible();
  await shoot(vendor, "bid-review");
  await vendor.getByRole("button", { name: "Send bid" }).click();
  await expect(vendor.getByRole("link", { name: /Combined bid\.pdf/ })).toBeVisible();
  await expect(vendor.getByText(/Bid received and sealed/)).toBeVisible();
  await shoot(vendor, "bid-sent");
  const picker = vendor.waitForEvent("filechooser");
  await vendor.getByRole("button", { name: "Replace bid" }).click();
  await (await picker).setFiles(await pdf("Revised quotation.pdf"));
  await expect(vendor.getByLabel("Company UEN")).toHaveValue("201912345K");
  await expect(vendor.getByText("Registered as UPWARD LIFTS PTE. LTD.")).toBeVisible();
  await shoot(vendor, "bid-replace", { focus: vendor.getByLabel("Company UEN") });
  await vendor.getByRole("button", { name: "Remove PDF" }).click();
  await expect(vendor.getByLabel("Company UEN")).toBeHidden();

  await showEmail(
    vendor,
    await getDevInboxHtml({ to: UPWARD.email, subject: "received your bid" }),
  );
  await shoot(vendor, "bid-receipt");
  await vendor.goto(upwardLink);

  const levelLink = await findLink(LEVEL.email);
  const sent = await vendorContext.request.post(
    new URL(`/api${new URL(levelLink).pathname}`, levelLink).href,
    {
      headers: WEBAPP_ORIGIN_HEADERS,
      multipart: { file: await pdf("Level Best - lifts.pdf"), uen: "53312345X" },
    },
  );

  expect(sent.ok()).toBe(true);

  await seedClosedTender({
    estateId: estate.id,
    createdById: agent.id,
    title: "Garden upkeep",
    bids: 2,
  });
  await seedClosedTender({
    estateId: estate.id,
    createdById: agent.id,
    title: "Repainting",
    bids: 0,
  });

  await page.goto("/tenders");
  await expect(page.getByText("4 vendors invited")).toBeVisible();
  await shoot(page, "list-taking-bids");

  await page.getByRole("button", { name: "Status" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: /Accepting/ })).toBeVisible();
  await shoot(page, "list-statuses");

  await page.goto(tenderPath);
  await expect(panel.getByText("2 of 4 vendors have bid")).toBeVisible();
  await shoot(page, "tender-sealed");
  await panel.getByText(UPWARD.name, { exact: true }).click({ button: "right" });
  await page.getByText("Restore vendor access", { exact: false }).first().click();
  const recovery = page.getByRole("dialog", { name: "Restore vendor access?" });
  await expect(recovery).toBeVisible();
  await shoot(page, "restore-access");
  await recovery.getByRole("button", { name: "Cancel" }).click();
  await expect(recovery).toBeHidden();
  await panel.getByRole("button", { name: `Resend ${GOING_UP.name} their invite` }).click();
  const resend = page.getByRole("dialog", { name: "Send a new link?" });
  await expect(resend).toBeVisible();
  await shoot(page, "resend");
  await resend.getByRole("button", { name: "Cancel" }).click();
  await expect(resend).toBeHidden();
  await panel.getByText("Details", { exact: true }).click();
  await shoot(page, "tender-details");

  await page.goto("/");
  await expect(page.getByText(TITLE).first()).toBeVisible();
  await shoot(page, "home");

  const councilContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const councilPage = await councilContext.newPage();

  await apiSignin({ page: councilPage, email: council.email, redirectPath: tenderPath });
  await waitUntilHydrated(councilPage);
  await expect(councilPage.getByRole("dialog").getByText("2 of 4 vendors have bid")).toBeVisible();
  await councilPage.getByRole("dialog").getByText("Details", { exact: true }).click();
  await shoot(councilPage, "council-view");

  await closeTender(tenderId);

  await vendor.reload();
  await expect(vendor.getByText("This tender has closed.")).toBeVisible();
  await shoot(vendor, "vendor-closed");

  await vendor.goto(await findLink(GOING_UP.email));
  await expect(vendor.getByText("You didn’t send a bid")).toBeVisible();
  await shoot(vendor, "vendor-no-bid");

  await vendor.goto(new URL(`/bid/${nanoid(32)}`, upwardLink).href);
  await expect(vendor.getByText("This link no longer works")).toBeVisible();
  await shoot(vendor, "link-ended");

  await page.goto(tenderPath);
  await expect(panel.getByText(/Combined bid\.pdf/)).toBeVisible();
  await shoot(page, "bids-opened");

  await panel.getByText(UPWARD.name, { exact: true }).click();
  await expect(panel.locator("canvas, img").first()).toBeVisible();
  await shoot(page, "bid-read");

  await page.goto("/tenders");
  await expect(page.getByRole("article", { name: TITLE }).getByText("Closed")).toBeVisible();
  await shoot(page, "list-closed");

  await councilContext.close();
  await vendorContext.close();
});

const pdf = async (name: string) => ({
  name,
  mimeType: "application/pdf",
  buffer: await readFile(path.join(REPO_DIR, "apps/design/public/samples/files/lifts-1.pdf")),
});

const waitUntilHydrated = async (page: Page) => {
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
};

type ClosedTender = {
  estateId: number;
  createdById: number;
  title: string;
  bids: number;
};

/** One more tender for the list, closed. Its bids are only counted there, so there are no files behind them. */
const seedClosedTender = async ({ estateId, createdById, title, bids }: ClosedTender) => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById,
      title,
      description: "",
      closesAt: new Date(Date.now() + 60_000),
    })
    .returning();

  for (const [index, { name, email }] of [UPWARD, LEVEL, SHAFT].entries()) {
    const [invite] = await db
      .insert(tenderInvites)
      .values({
        tenderId: tender.id,
        vendorName: name,
        email,
        tokenHash: nanoid(),
        sentAt: new Date(),
      })
      .returning();

    if (index < bids) {
      await db.insert(tenderBids).values({
        inviteId: invite.id,
        storageKey: nanoid(),
        fileName: "bid.pdf",
        size: 1,
        submittedAt: new Date(),
      });
    }
  }

  await closeTender(tender.id);
};

/** Nobody can move a deadline, so this switches the trigger off, inside a transaction nothing else sees. */
const closeTender = async (id: string) => {
  await db.transaction(async (tx) => {
    await tx.execute(sql`ALTER TABLE "Tender" DISABLE TRIGGER "Tender_refuse_change"`);
    await tx
      .update(tenders)
      .set({
        closesAt: new Date(Date.now() - 1000),
      })
      .where(eq(tenders.id, id));
    await tx.execute(sql`ALTER TABLE "Tender" ENABLE TRIGGER "Tender_refuse_change"`);
  });
};
