import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import {
  envelopeItems,
  envelopes,
  events,
  fields,
  files,
  fileVersions,
  recipients,
  teamMembers,
} from "@db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedFile } from "@db/seed/files";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { SigningStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";

import { newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { EDITOR_PATH } from "../fixtures/file-paths";
import { waitForHydration } from "../fixtures/hydration";
import { triggerScheduled } from "../fixtures/scheduled";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const EXAMPLE_PDF_PATH = path.join(import.meta.dirname, "../../../../assets/example.pdf");

test.describe.configure({ mode: "parallel" });

const openFiles = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
};

const tileOf = (page: Page, name: string) => page.getByRole("article", { name });

test("[FILES]: search finds a contract, and the panel stays for another tile and closes outside", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ teamId: team.id, name: "Lift contract", vendor: "Up Example" });
  await seedFile({ teamId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await openFiles(page, user.email);

  await tileOf(page, "Lift contract").click();
  await expect(page.getByRole("dialog", { name: "Lift contract" })).toBeVisible();

  await tileOf(page, "Garden contract").getByText("Garden contract").click();
  await expect(page.getByRole("dialog", { name: "Garden contract" })).toBeVisible();

  await page.getByRole("heading", { name: "Files" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await (await openSearch(page)).fill("contract");
  await page.getByRole("option", { name: "Show every file for “contract”" }).click();
  await expect(page.getByRole("heading", { name: "2 files for “contract”" })).toBeVisible();

  await page.goto("/files?q=leafy+ongoing");
  await expect(tileOf(page, "Garden contract")).toBeVisible();
  await expect(tileOf(page, "Lift contract")).toHaveCount(0);
});

test("[FILES]: an agent marks a contract ended", async ({ page }) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await seedFile({ teamId: team.id, name: "Lift contract" });
  await openFiles(page, agent.email);
  await tileOf(page, "Lift contract").click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Mark ended" }).click();
  await page
    .getByRole("dialog", { name: "Mark this contract ended?" })
    .getByRole("button", { name: "Mark ended" })
    .click();
  await expect(panel.getByRole("button", { name: "Mark ended" })).toHaveCount(0);

  await page.reload();
  await expect(tileOf(page, "Lift contract")).toContainText("Ended");
});

test("[FILES]: an agent adds a category from a file, and a council member finds the file by it", async ({
  page,
  browser,
}) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedFile({ teamId: team.id, name: "Tender report" });
  await openFiles(page, agent.email);
  await tileOf(page, "Tender report").click();

  const panel = page.getByRole("dialog", { name: "Tender report" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Edit categories" }).click();

  const editor = page.getByRole("dialog", { name: "Edit categories" });

  await editor.getByRole("checkbox", { name: "Finance" }).check();
  await editor.getByRole("button", { name: "New category" }).click();

  const creator = page.getByRole("dialog", { name: "New category" });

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

  const councilContext = await browser.newContext();
  const councilPage = await councilContext.newPage();

  await apiSignin({
    page: councilPage,
    email: council.email,
    redirectPath: "/files?q=repainting",
  });
  await waitForHydration(councilPage, "main h1");
  await expect(councilPage.getByRole("button", { name: "Categories" })).toHaveCount(0);
  await tileOf(councilPage, "Tender report").click();

  const councilPanel = councilPage.getByRole("dialog", { name: "Tender report" });

  await councilPanel.locator("label").filter({ hasText: "Details" }).click();
  await expect(councilPanel.getByText("Repainting")).toBeVisible();
  await expect(councilPanel.getByRole("button", { name: "Edit categories" })).toHaveCount(0);

  await councilContext.close();
});

test("[FILES]: a council member can't mark a contract ended", async ({ page }) => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedFile({ teamId: team.id, name: "Lift contract", endsOn: "2099-12-31" });
  await openFiles(page, council.email);
  await tileOf(page, "Lift contract").click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("link", { name: "Download" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Mark ended" })).toHaveCount(0);
});

test("[FILES]: a council member uploads a PDF, and anything else is refused", async ({ page }) => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const pdf = fs.readFileSync(EXAMPLE_PDF_PATH);

  await apiSignin({ page, email: council.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  await page.locator("input[type=file]").setInputFiles([
    { name: "Council minutes.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Notes.txt", mimeType: "text/plain", buffer: Buffer.from("Not a PDF") },
  ]);

  const failed = page.getByRole("listitem").filter({ hasText: "Notes.txt" });

  await expect(page.getByText("Couldn’t upload 1 of 2 files")).toBeVisible();
  await expect(failed.getByText("Only PDFs can be uploaded")).toBeVisible();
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

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("definition").filter({ hasText: council.name })).toBeVisible();

  const saved = page.waitForEvent("download");

  await panel.getByRole("link", { name: "Download" }).click();
  expect((await saved).suggestedFilename()).toBe("Council minutes.pdf");
});

test("[FILES]: a PDF whose picture takes too long goes up without one, and the drawing stops", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  // The picture never comes out of the canvas, and `data-stopped-workers` counts what is ended.
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = () => {};

    const { terminate } = Worker.prototype;

    Worker.prototype.terminate = function stop() {
      const { dataset } = document.documentElement;

      dataset.stoppedWorkers = String(Number(dataset.stoppedWorkers ?? 0) + 1);
      terminate.call(this);
    };
  });
  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);

  await expect(tileOf(page, "example")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("html")).toHaveAttribute("data-stopped-workers", "1");

  const [version] = await db
    .select({
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(eq(files.teamId, team.id));

  expect(version).toEqual({ previewKey: null });
});

test("[FILES]: an agent uploads a PDF and starts a request for signatures on it", async ({
  page,
}) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await apiSignin({ page, email: agent.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);
  await tileOf(page, "example").click();

  const panel = page.getByRole("dialog", { name: "example" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Request signatures" }).click();
  await page.waitForURL(EDITOR_PATH);
  await expect(page.getByRole("button", { name: "Add who signs" })).toBeVisible();

  await page.goto("/");
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Drafts example" }).click();
  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("link", { name: "Continue draft" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Request signatures" })).toHaveCount(0);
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
      where: eq(files.teamId, team.id),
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
            teamId: team.id,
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

test("[FILES]: sealing a contract signs its file, and sealing it again shows the newer PDF", async () => {
  const { user: admin, team } = await seedUser();
  const contract = await seedPendingDocument(admin, team.id, [seedTestEmail()]);
  const { fileId } = contract.envelopeItems[0];

  await db.delete(fields).where(eq(fields.envelopeId, contract.id));
  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
      signedAt: new Date(Date.now() - 60 * 60 * 1000),
    })
    .where(eq(recipients.envelopeId, contract.id));

  // The sweep seals what everyone has signed but is still pending.
  const seal = async () => {
    await db
      .update(envelopes)
      .set({
        status: "PENDING",
      })
      .where(eq(envelopes.id, contract.id));
    await triggerScheduled({ cron: "*/15 * * * *" });
  };

  const findKinds = async () => {
    const versions = await db.query.fileVersions.findMany({
      where: eq(fileVersions.fileId, fileId),
      orderBy: asc(fileVersions.createdAt),
    });

    return versions.map(({ kind }) => kind);
  };

  await seal();
  await expect.poll(findKinds, { timeout: 30_000 }).toEqual(["UPLOADED", "SIGNED"]);

  const sealed = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, contract.id),
  });

  expect(sealed?.status).toBe("COMPLETED");

  await seal();
  await expect.poll(findKinds, { timeout: 30_000 }).toEqual(["UPLOADED", "SIGNED", "SIGNED"]);
});

test("[FILES]: a deleted file goes to the trash, and comes back when it's restored", async ({
  page,
}) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await seedFile({ teamId: team.id, name: "Old minutes", signedAt: null });
  await seedFile({ teamId: team.id, name: "Lift contract" });
  await openFiles(page, agent.email);

  await tileOf(page, "Lift contract").click();

  const signed = page.getByRole("dialog", { name: "Lift contract" });

  await expect(signed).toBeVisible();
  await page.getByRole("heading", { name: "Files" }).click();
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

test("[FILES]: home shows a council member what waits for them, only when it's their turn, and files shows every file", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedPendingDocument(owner, team.id, [council], {
    createDocumentOptions: { title: "Roof repairs" },
  });
  await seedPendingDocument(owner, team.id, [seedTestEmail()], {
    createDocumentOptions: { title: "Garden repairs" },
  });
  await seedDraftDocument(owner, team.id, [], {
    createDocumentOptions: { title: "Gate repairs" },
  });
  await openFiles(page, council.email);

  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(tileOf(page, "Garden repairs")).toContainText("0 of 1 signed");
  await expect(tileOf(page, "Gate repairs")).toContainText("Draft");

  await tileOf(page, "Garden repairs").hover();
  await page.getByRole("button", { name: "More for Garden repairs" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Download"]);
  await page.keyboard.press("Escape");

  await page.goto("/");
  await waitForHydration(page, "main h1");

  const waiting = page.getByRole("region", { name: "Waiting for you" });

  await expect(waiting.getByRole("button")).toHaveCount(1);
  await waiting.getByRole("button", { name: "To sign Roof repairs" }).click();
  await page
    .getByRole("dialog", { name: "Roof repairs" })
    .getByRole("link", { name: "Sign" })
    .click();
  await page.waitForURL(/\/sign\//);
});

test("[FILES]: a pile lays its files out, and picked ones are deleted or cancelled together", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  for (const title of ["First draft", "Second draft"]) {
    await seedDraftDocument(user, team.id, [], { createDocumentOptions: { title } });
  }

  await seedPendingDocument(user, team.id, [seedTestEmail()], {
    createDocumentOptions: { title: "Roof repairs" },
  });
  await openFiles(page, user.email);

  const actions = page.getByRole("group", { name: "Actions for the picked files" });
  const pick = async (name: string) => {
    await tileOf(page, name).hover();
    await page.getByRole("checkbox", { name: `Pick ${name}` }).check();
  };

  await pick("Roof repairs");
  await expect(actions.getByRole("button", { name: "Delete" })).toBeDisabled();
  await actions.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Cancel documents" }).click();
  await expect(tileOf(page, "Roof repairs")).toContainText("Cancelled");
  await expect(actions).toHaveCount(0);

  await page.goto("/");
  await waitForHydration(page, "main h1");
  await expect(tileOf(page, "First draft")).toHaveCount(0);
  await page.getByRole("button", { name: "Drafts 2 files" }).click();
  await pick("First draft");
  await pick("Second draft");
  await actions.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete 2 files?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("button", { name: /^Drafts/ })).toHaveCount(0);

  await page.goto("/files");
  await expect(page.getByRole("button", { name: "Trash" })).toBeVisible();
});

test("[FILES]: deleting what's picked leaves a picked file that a search hides", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ teamId: team.id, name: "Garden minutes", signedAt: null });
  await seedFile({ teamId: team.id, name: "Lift minutes", signedAt: null });
  await seedFile({ teamId: team.id, name: "Lift plan", signedAt: null });
  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  await tileOf(page, "Garden minutes").hover();
  await page.getByRole("checkbox", { name: "Pick Garden minutes" }).check();

  await (await openSearch(page)).fill("lift");
  await page.getByRole("option", { name: "Show every file for “lift”" }).click();
  await expect(tileOf(page, "Garden minutes")).toHaveCount(0);
  await tileOf(page, "Lift minutes").hover();
  await page.getByRole("checkbox", { name: "Pick Lift minutes" }).check();

  await page
    .getByRole("group", { name: "Actions for the picked files" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(tileOf(page, "Lift minutes")).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(tileOf(page, "Garden minutes")).toBeVisible();
});

test("[FILES]: home points an agent at a contract whose signer left, and the panel replaces them", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedPendingDocument(user, team.id, [council], {
    createDocumentOptions: { title: "Roof repairs" },
  });
  await db
    .update(teamMembers)
    .set({
      endedAt: new Date(),
    })
    .where(eq(teamMembers.userId, council.id));
  await apiSignin({ page, email: user.email, redirectPath: "/" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: "Signer left Roof repairs" }).click();

  const panel = page.getByRole("dialog", { name: "Roof repairs" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("button", { name: /replace/i })).toBeVisible();
});

test("[FILES]: a request cancelled from its tile is cancelled in the panel that had shown it", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedPendingDocument(user, team.id, [seedTestEmail()], {
    createDocumentOptions: { title: "Roof repairs" },
  });
  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  const panel = page.getByRole("dialog", { name: "Roof repairs" });
  const menu = panel.getByTestId("document-page-view-action-btn");

  await tileOf(page, "Roof repairs").click();
  await expect(menu).toBeVisible();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);

  await tileOf(page, "Roof repairs").hover();
  await page.getByRole("button", { name: "More for Roof repairs" }).click();
  await page.getByRole("menuitem", { name: "Cancel request" }).click();
  await page.getByRole("button", { name: "Cancel document" }).click();
  await expect(tileOf(page, "Roof repairs")).toContainText("Cancelled");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await tileOf(page, "Roof repairs").click();
  await menu.click();
  await expect(page.getByRole("menuitem")).toHaveText(["Audit Logs", "Duplicate"]);
});

test("[FILES]: links from when the files were home still open them", async ({ page }) => {
  const { user, team } = await seedUser();

  const contract = await seedPendingDocument(user, team.id, [seedTestEmail()], {
    createDocumentOptions: { title: "Roof repairs" },
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/?file=${contract.envelopeItems[0].fileId}`,
  });
  await expect(page.getByRole("dialog", { name: "Roof repairs" })).toBeVisible();

  await page.goto("/?q=roof");
  await expect(page).toHaveURL("/files?q=roof");
  await expect(tileOf(page, "Roof repairs")).toBeVisible();
});

test("[FILES]: home lists what happened to files and contracts", async ({ page }) => {
  const { user, team } = await seedUser();

  await seedPendingDocument(user, team.id, [seedTestEmail()], {
    createDocumentOptions: { title: "Roof repairs" },
  });
  await openFiles(page, user.email);
  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);
  await expect(tileOf(page, "example")).toBeVisible();

  await tileOf(page, "Roof repairs").hover();
  await page.getByRole("button", { name: "More for Roof repairs" }).click();
  await page.getByRole("menuitem", { name: "Cancel request" }).click();
  await page.getByRole("button", { name: "Cancel document" }).click();
  await expect(tileOf(page, "Roof repairs")).toContainText("Cancelled");

  await page.goto("/");

  const activity = page.getByRole("region", { name: "Activity" });

  await expect(
    activity.getByRole("link", { name: "Roof repairs" }).filter({ hasText: "cancelled it" }),
  ).toBeVisible();

  // The contract's own file, and the one uploaded here.
  await activity.getByRole("button", { name: "2 files uploaded" }).click();
  await expect(activity.getByTitle("uploaded example")).toBeVisible();
});

test("[FILES]: home loads earlier activity as it is scrolled, and counts a day once all of it is in", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const now = Date.now();
  const longDay = now - 30 * 24 * 60 * 60 * 1000;

  await db.insert(events).values(
    Array.from({ length: 90 }, (_, index) => ({
      teamId: team.id,
      kind: "files.uploaded",
      actorId: user.id,
      actorName: "Namey McFakerson",
      thingType: "file",
      thingId: `file_${index + 1}`,
      data: { title: `Report ${index + 1}` },
      // The first 60 happened at once, so their day takes several pages to load.
      createdAt: new Date(index < 60 ? longDay + index : now - (90 - index) * 60 * 60 * 1000),
    })),
  );
  await apiSignin({ page, email: user.email, redirectPath: "/" });

  const activity = page.getByRole("region", { name: "Activity" });
  const longDayCount = activity.getByRole("button", { name: "60 files uploaded" });

  await expect(async () => {
    await page.mouse.wheel(0, 2000);
    await expect(longDayCount).toBeInViewport({ timeout: 500 });
  }).toPass();

  await longDayCount.click();
  await expect(activity.getByText(/^Report \d+$/)).toHaveCount(60);
  await expect(activity.getByText("Report 1", { exact: true })).toHaveCount(1);
});

test("[FILES]: home's activity says a file was deleted as soon as it is", async ({ page }) => {
  const { user, team } = await seedUser();

  await seedDraftDocument(user, team.id, [], { createDocumentOptions: { title: "Roof repairs" } });
  await seedDraftDocument(user, team.id, [], { createDocumentOptions: { title: "Gate repairs" } });
  await apiSignin({ page, email: user.email, redirectPath: "/" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: /^Drafts/ }).click();
  await tileOf(page, "Roof repairs").hover();
  await page.getByRole("button", { name: "More for Roof repairs" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();

  const activity = page.getByRole("region", { name: "Activity" });

  await activity.getByRole("button", { name: "1 file moved to the trash" }).click();
  await expect(activity.getByTitle("moved Roof repairs to the trash")).toBeVisible();
});
