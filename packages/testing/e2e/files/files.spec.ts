import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { categories, envelopeItems, files, fileCategories } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedFile } from "@db/seed/files";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { waitForHydration } from "../fixtures/hydration";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const EXAMPLE_PDF_PATH = path.join(import.meta.dirname, "../../../../assets/example.pdf");

test.describe.configure({ mode: "parallel" });

const openFiles = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
};

/** The page's own empty space, which closes the panel. */
const clickBesideTiles = async (page: Page) =>
  await page.getByRole("main").click({
    position: {
      x: 8,
      y: 8,
    },
  });

const tileOf = (page: Page, name: string) => page.getByRole("article", { name });

test("[FILES]: search finds a contract", async ({ page }) => {
  const { user, team } = await seedUser();

  await seedFile({ estateId: team.id, name: "Lift contract", vendor: "Up Example" });
  await seedFile({ estateId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await openFiles(page, user.email);

  await (await openSearch(page)).fill("contract");
  await page.getByRole("option", { name: "Show every file for “contract”" }).click();
  await expect(page.getByRole("heading", { name: "2 files for “contract”" })).toBeVisible();

  await page.goto("/files?q=leafy+signed");
  await expect(tileOf(page, "Garden contract")).toBeVisible();
  await expect(tileOf(page, "Lift contract")).toHaveCount(0);
});

test("[FILES]: a tag added by its alias can be undone, and what's left is kept across a reload", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ estateId: team.id, name: "Bundle" });
  await openFiles(page, user.email);
  await tileOf(page, "Bundle").click();

  const panel = page.getByRole("dialog", { name: "Bundle" });
  const picker = page.getByLabel("Find a tag");

  await panel.getByRole("button", { name: "Add tag" }).click();
  await picker.fill("Elevator");
  await picker.press("Enter");
  await expect(panel.getByRole("button", { name: "Remove Lifts" })).toBeVisible();

  await panel.getByRole("button", { name: "Add tag" }).click();
  await picker.fill("Finance");
  await picker.press("Enter");
  await expect(panel.getByRole("button", { name: "Remove Finance" })).toBeVisible();
  await panel.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Remove Finance" })).toHaveCount(0);

  await openFiles(page, user.email);
  await tileOf(page, "Bundle").click();
  await expect(panel.getByRole("button", { name: "Remove Lifts" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Remove Finance" })).toHaveCount(0);
});

test("[FILES]: an agent adds a tag from a file, and renames it in the settings", async ({
  page,
}) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

  await seedFile({ estateId: team.id, name: "Tender report" });
  await openFiles(page, agent.email);
  await tileOf(page, "Tender report").click();

  const panel = page.getByRole("dialog", { name: "Tender report" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Add description" }).click();
  await panel.getByRole("textbox", { name: "Description" }).fill("Exterior work proposals");
  await panel.getByText("Added", { exact: true }).click();
  await expect(panel.getByRole("button", { name: "Edit description" })).toHaveText(
    "Exterior work proposals",
  );

  await panel.getByRole("button", { name: "Add tag" }).click();
  await page.getByLabel("Find a tag").fill("Repainting");
  await page.getByRole("button", { name: "Create “Repainting”" }).click();
  await expect(panel.getByRole("button", { name: "Remove Repainting" })).toBeVisible();

  await page.goto("/settings/estate");
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Edit Repainting" }).click();

  const renamer = page.getByRole("dialog", { name: "Edit tag" });

  await renamer.getByLabel("Name").fill("Repaint");
  await renamer.getByLabel("Search aliases").fill("Paintwork");
  await renamer.getByRole("button", { name: "Save" }).click();
  await expect(renamer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Repaint", exact: true })).toBeVisible();

  await (await openSearch(page)).fill("Paintwork");
  await page.getByRole("option", { name: /Repaint/ }).click();
  await expect(page.getByRole("heading", { name: "1 result for “Repaint”" })).toBeVisible();
  const hit = page.getByRole("link", { name: /Tender report/ });
  await expect(hit).toContainText("Exterior work proposals");
  await hit.click();
  await expect(panel.getByRole("button", { name: "Remove Repaint", exact: true })).toBeVisible();
});

test("[FILES]: a council member uploads a PDF, and anything else is refused", async ({ page }) => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const pdf = fs.readFileSync(EXAMPLE_PDF_PATH);

  await apiSignin({ page, email: council.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  await page.locator("input[type=file]").setInputFiles([
    { name: "Council minutes.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Notes.txt", mimeType: "text/plain", buffer: Buffer.from("Not a PDF") },
  ]);

  const failed = page.getByRole("listitem").filter({ hasText: "Notes.txt" });

  await expect(page.getByText("Couldn’t upload 1 of 2 files")).toBeVisible();
  await expect(failed.getByText("Only PDFs and photos can be uploaded")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(failed).toHaveCount(0);
  await tileOf(page, "Council minutes").click();

  const panel = page.getByRole("dialog", { name: "Council minutes" });

  await expect(panel.locator("[data-pdf-content] img").first()).toBeVisible({ timeout: 30_000 });

  const href = await panel.getByLabel("Download").getAttribute("href");
  const download = await page.request.get(assertFound(href, "download link"));

  expect(await download.body()).toEqual(pdf);

  const versionId = assertFound(/pdf\/([^?]+)/.exec(href ?? "")?.[1], "version id");
  const previewPath = `/api/files/preview/${versionId}`;
  const preview = await page.request.get(previewPath);
  const anonymousApi = await newAnonymousApi();

  expect(preview.headers()["content-type"]).toBe("image/webp");
  expect(preview.headers()["cache-control"]).toBe("private, no-store");
  // The magic number of a WebP file.
  expect((await preview.body()).subarray(8, 12).toString()).toBe("WEBP");
  expect((await anonymousApi.get(previewPath)).status()).toBe(401);

  const tilePicture = await page.request.get(`${previewPath}?for=tile`);

  expect(tilePicture.headers()["cache-control"]).toBe("private, no-store");
  expect((await tilePicture.body()).subarray(8, 12).toString()).toBe("WEBP");
  expect((await tilePicture.body()).length).toBeLessThan((await preview.body()).length);
  expect((await anonymousApi.get(`${previewPath}?for=tile`)).status()).toBe(401);

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("definition").filter({ hasText: council.name })).toBeVisible();

  const saved = page.waitForEvent("download");

  await panel.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Download" }).click();
  expect((await saved).suggestedFilename()).toBe("Council minutes.pdf");
});

test("[FILES]: two people asking for signatures on one file at once start one request", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);
  await expect(tileOf(page, "example")).toBeVisible();

  const file = assertFound(
    await db.query.files.findFirst({
      where: eq(files.estateId, team.id),
    }),
    "file",
  );

  const results = await Promise.all(
    Array.from(
      { length: 4 },
      async () =>
        await callFate(page, {
          kind: "mutation",
          name: "envelope.requestSignatures",
          input: {
            estateId: team.id,
            fileId: file.id,
          },
          select: ["envelopeId"],
        }),
    ),
  );

  expect(results.filter(({ ok }) => ok)).toHaveLength(1);
  expect(
    await db.query.envelopeItems.findMany({
      where: eq(envelopeItems.fileId, file.id),
    }),
  ).toHaveLength(1);
});

test("[FILES]: a deleted file goes to the trash, and comes back when it's restored", async ({
  page,
}) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });

  await seedFile({ estateId: team.id, name: "Old minutes", signedAt: null });
  await seedFile({ estateId: team.id, name: "Lift contract" });
  await openFiles(page, agent.email);

  await tileOf(page, "Lift contract").click();

  const signed = page.getByRole("dialog", { name: "Lift contract" });

  await expect(signed).toBeVisible();
  await clickBesideTiles(page);
  await expect(signed).toHaveCount(0);

  await page.getByRole("button", { name: "More for Lift contract" }).click();
  await expect(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "More for Old minutes" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete" })
    .click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(tileOf(page, "Old minutes")).toHaveCount(0);

  await page.getByRole("button", { name: "Trash" }).click();

  const trash = page.getByRole("dialog", { name: "Trash" });

  await expect(trash.getByText(`Deleted by ${agent.name}`)).toBeVisible();
  await trash.getByRole("button", { name: "Restore Old minutes" }).click();
  await expect(trash.getByText("The trash is empty")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Old minutes" })).toHaveCount(0);
  await trash.getByRole("button", { name: "Close" }).click();
  await expect(tileOf(page, "Old minutes")).toBeVisible();

  await page.reload();
  await expect(tileOf(page, "Old minutes")).toBeVisible();
});

test("[FILES]: home opens a linked file that none of its posts is about", async ({ page }) => {
  const { user, team } = await seedUser();
  const { id } = await seedFile({ estateId: team.id, name: "Old minutes", vendor: "Up Example" });

  await apiSignin({ page, email: user.email, redirectPath: `/?file=${id}` });

  const panel = page.getByRole("dialog", { name: "Old minutes" });

  await expect(panel).toBeVisible();
  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("button", { name: "Add description" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL("/");
});

test("[FILES]: home keeps the post of a file that was deleted, and what's said about it", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedDraftDocument(user, team.id, [], { createDocumentOptions: { title: "Roof repairs" } });
  await openFiles(page, user.email);
  await tileOf(page, "Roof repairs").hover();
  await page.getByRole("button", { name: "More for Roof repairs" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(tileOf(page, "Roof repairs")).toHaveCount(0);

  await page.goto("/");
  await waitForHydration(page, "main h1");

  const post = page
    .getByRole("region", { name: "Activity" })
    .getByRole("article")
    .filter({ hasText: "uploaded Roof repairs" });

  await post.getByRole("button", { name: "Add reaction" }).click();
  await page.getByRole("button", { name: "React with 👍" }).click();
  await post.getByRole("button", { name: "Comment", exact: true }).click();
  await page.keyboard.type("We have a newer one");
  await page.keyboard.press("Enter");
  await expect(post.getByRole("textbox")).toHaveValue("");

  await page.reload();
  await expect(post.getByText("We have a newer one", { exact: true })).toBeVisible();
  await expect(post.getByRole("button", { name: /👍/ })).toHaveAttribute("aria-pressed", "true");
});

test("[FILES]: opens with its pictures already loaded, and keeps them for the next visit", async ({
  page,
}) => {
  const { user } = await seedUser();
  const asked: Array<string> = [];

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
  await page.locator("input[type=file]").setInputFiles({
    name: "Notice board.png",
    mimeType: "image/png",
    buffer: await page.screenshot(),
  });
  await expect(tileOf(page, "Notice board").locator("img")).toBeVisible();

  // Asked for by home, not by the page before it.
  const loaded = page.waitForResponse(
    (response) =>
      response.url().endsWith("?for=tile") &&
      new URL(response.request().headers().referer ?? "").pathname === "/",
  );

  await page.goto("/");
  await (await loaded).finished();

  page.on("request", (request) => {
    if (request.url().includes("/api/files/preview/")) {
      asked.push(request.url());
    }
  });

  const session = await page.context().newCDPSession(page);
  const sidebar = page.getByTestId("app-sidebar");

  for (const [name, path] of [
    ["Files", "/files"],
    ["Home", "/"],
    ["Files", "/files"],
  ]) {
    // What a browser does to a picture no page shows any more.
    await session.send("HeapProfiler.collectGarbage");
    await sidebar.getByRole("link", { name }).click();
    await expect(page).toHaveURL(path);
    await expect(page.locator("main article img").first()).toBeVisible();
  }

  expect(asked).toEqual([]);
});

test("[FILES]: an admin previews a tag merge and can undo an alias edit", async ({ page }) => {
  const { user, team } = await seedUser();
  await db.insert(categories).values({
    estateId: team.id,
    name: "Cabins",
    description: "Cabin equipment",
  });
  await apiSignin({ page, email: user.email, redirectPath: "/settings/estate" });
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Edit Cabins" }).click();
  const editor = page.getByRole("dialog", { name: "Edit tag" });
  await editor.getByLabel("Search aliases").fill("Carriages");
  await editor.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Undo alias change" }).click();
  await expect(page.getByRole("button", { name: "Undo alias change" })).toHaveCount(0);
  await page.getByRole("button", { name: "Merge Cabins" }).click();
  const dialog = page.getByRole("dialog", { name: "Merge Cabins" });
  await dialog.getByRole("combobox", { name: "Tag to keep" }).click();
  await dialog.getByRole("option", { name: "Lifts" }).click();
  const submit = dialog.getByRole("button", { name: "Merge tags" });
  await expect(submit).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await submit.click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await waitForHydration(page, "main h1");
  await expect(page.getByRole("button", { name: "Edit Lifts" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Cabins" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit Lifts" }).click();
  await expect(editor.getByLabel("Search aliases")).toHaveValue("Cabins");
});

test("[FILES]: an admin explicitly approves a recurring pattern for future uploads", async ({
  page,
}) => {
  const { team, user } = await seedUser();
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
  const [tag] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.estateId, team.id), eq(categories.name, "Finance")));
  const pattern = "Consolidated supplier payment register";
  for (let i = 0; i < 5; i++) {
    const file = await seedFile({ estateId: team.id, name: "Register " + i });
    await db
      .update(files)
      .set({
        tagFingerprint: "sample" + i,
        filingPattern: pattern,
      })
      .where(eq(files.id, file.id));
    await db.insert(fileCategories).values({
      fileId: file.id,
      categoryId: tag.id,
      example: pattern,
      reviewerId: i % 2 ? agent.id : user.id,
      status: "APPLIED",
      setBy: "PERSON",
      decidedAt: new Date(Date.now() - (i + 1) * 86_400_000),
    });
  }
  await apiSignin({ page, email: user.email, redirectPath: "/settings/estate" });
  await waitForHydration(page, "main h1");
  await expect(page.getByText(pattern, { exact: true })).toBeVisible();
  const approve = page.getByRole("button", { name: "Approve rule" });
  await approve.click();
  await expect(approve).toHaveCount(0);
  await page.reload();
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Edit Finance", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Filing rules" })).toHaveValue(pattern);
});

test("[FILES]: files picked together share a post to go through, and one picked later has its own", async ({
  page,
}) => {
  const { user } = await seedUser();
  const pdf = fs.readFileSync(EXAMPLE_PDF_PATH);
  // Different bytes, or the second would be a copy of the first.
  const makePdf = (name: string) => ({
    name: `${name}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.concat([pdf, Buffer.from(`\n%${name}`)]),
  });

  await openFiles(page, user.email);

  const picker = page.locator("input[type=file]");

  await picker.setInputFiles([makePdf("Quote"), makePdf("Plan")]);
  await expect(page.getByText("2 files uploaded")).toBeVisible();
  await picker.setInputFiles([makePdf("Minutes")]);
  await expect(tileOf(page, "Minutes")).toBeVisible();

  await page.goto("/");
  await waitForHydration(page, "main h1");

  const posts = page.getByRole("region", { name: "Activity" }).getByRole("article");

  await expect(posts).toHaveCount(2);
  await expect(posts.first()).toContainText("uploaded Minutes");
  await expect(posts.last()).toContainText("uploaded 2 files");

  await posts.last().getByRole("button", { name: "Open Quote" }).click();
  await expect(page.getByRole("dialog", { name: "Quote" })).toBeVisible();

  const next = page.getByRole("button", { name: "Next file" });
  const previous = page.getByRole("button", { name: "Previous file" });

  // Two are sent at once, so either can be first.
  await ((await next.isEnabled()) ? next : previous).click();
  await expect(page.getByRole("dialog", { name: "Plan" })).toBeVisible();
});

test("[FILES]: the same PDF picked twice is added once, and again when told to", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const buffer = fs.readFileSync(EXAMPLE_PDF_PATH);

  await openFiles(page, user.email);
  await page.locator("input[type=file]").setInputFiles([
    { name: "Lease.pdf", mimeType: "application/pdf", buffer },
    { name: "Lease (1).pdf", mimeType: "application/pdf", buffer },
  ]);

  await expect(page.getByText("This file is already in Files")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(await db.$count(files, eq(files.estateId, team.id))).toBe(1);

  await expect(page.getByText(`by ${user.name}`)).toBeVisible();
  await page.getByRole("button", { name: "Upload anyway" }).click();
  await expect(page.getByText("2 files uploaded")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(2);
});
