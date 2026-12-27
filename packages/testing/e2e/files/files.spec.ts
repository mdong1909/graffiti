import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { categories, envelopeItems, files } from "@db/schema/index";
import { seedDraftDocument } from "@db/seed/documents";
import { seedFile } from "@db/seed/files";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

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

test("[FILES]: an agent saves a filing rule from a document and removes it in estate settings", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const pattern = "Monthly summary table with bills from several suppliers";
  await seedFile({ estateId: team.id, name: "Bundle" });
  await openFiles(page, user.email);
  await tileOf(page, "Bundle").click();
  const panel = page.getByRole("dialog", { name: "Bundle" });
  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Edit tags" }).click();
  const editor = page.getByRole("dialog", { name: "Edit tags" });
  await editor.getByRole("checkbox", { name: "Finance" }).check();
  await editor.getByRole("checkbox", { name: "Remember this type of document" }).check();
  await editor.getByLabel("How to recognize similar documents").fill(pattern);
  await editor.getByRole("checkbox", { name: "Always file matches under Finance" }).check();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText(pattern, { exact: false })).toBeVisible();
  await page.goto("/settings/estate");
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Edit Finance", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Edit tag" });
  await expect(settings.getByRole("textbox", { name: "Filing rules" })).toHaveValue(pattern);
  const monthly = settings.getByRole("switch", { name: /Monthly invoice submissions/ });
  await expect(monthly).toBeChecked();
  await monthly.click();
  await settings.getByRole("textbox", { name: "Filing rules" }).fill("");
  await settings.getByRole("button", { name: "Save" }).click();
  await expect(settings).toHaveCount(0);
  await page.reload();
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Edit Finance", exact: true }).click();
  await expect(settings.getByRole("textbox", { name: "Filing rules" })).toHaveValue("");
  await expect(monthly).not.toBeChecked();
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
  await panel.getByRole("button", { name: "Edit tags" }).click();

  const editor = page.getByRole("dialog", { name: "Edit tags" });

  await editor.getByRole("checkbox", { name: "Finance" }).check();
  await editor.getByLabel("File description").fill("Exterior work proposals");
  await editor.getByRole("button", { name: "New tag" }).click();

  const creator = page.getByRole("dialog", { name: "New tag" });

  await creator.getByLabel("Name").fill("Repainting");
  await creator.getByLabel("What belongs in it").fill("The project to repaint the estate");
  await creator.getByRole("button", { name: "Create" }).click();
  await expect(creator).toHaveCount(0);
  await expect(editor.getByRole("checkbox", { name: "Repainting" })).toBeChecked();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor).toHaveCount(0);
  await expect(panel.getByRole("definition").filter({ hasText: "Finance" })).toContainText(
    "Repainting",
  );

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
  await expect(page.getByRole("heading", { name: "1 result for “#Repaint”" })).toBeVisible();
  const hit = page.getByRole("link", { name: /Tender report/ });
  await expect(hit).toContainText("Exterior work proposals");
  await hit.click();
  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("definition").filter({ hasText: "Finance" })).toContainText(
    "Repaint",
  );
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

  await panel.getByRole("link", { name: "Download" }).click();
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
  await expect(panel.getByRole("button", { name: "Edit tags" })).toBeVisible();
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
