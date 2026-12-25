import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import {
  envelopeItems,
  envelopes,
  fields,
  files,
  fileVersions,
  recipients,
} from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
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
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const EXAMPLE_PDF_PATH = path.join(import.meta.dirname, "../../../../assets/example.pdf");

test.describe.configure({ mode: "parallel" });

const openFiles = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: "/files" });
  await waitForHydration(page, "tbody tr");
};

const rowOf = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });

test("[FILES]: search finds a contract, and the panel stays for another row and closes outside", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ teamId: team.id, name: "Lift contract", vendor: "Up Example" });
  await seedFile({ teamId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await openFiles(page, user.email);

  await rowOf(page, "Lift contract").click();
  await expect(page.getByRole("dialog", { name: "Lift contract" })).toBeVisible();

  await rowOf(page, "Garden contract").getByRole("button").click();
  await expect(page.getByRole("dialog", { name: "Garden contract" })).toBeVisible();

  await page.getByRole("heading", { name: "Files" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByLabel("Search files").fill("leafy ongoing");
  await expect(rowOf(page, "Garden contract")).toBeVisible();
  await expect(rowOf(page, "Lift contract")).toHaveCount(0);
});

test("[FILES]: an agent fills in a contract, then marks it ended", async ({ page }) => {
  const { team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

  await seedFile({ teamId: team.id, name: "Lift contract" });
  await openFiles(page, agent.email);
  await rowOf(page, "Lift contract").click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByText("Still missing: vendor, area of work, and dates")).toBeVisible();
  await panel.getByRole("button", { name: "Edit" }).click();

  const form = page.getByRole("dialog", { name: "Edit file" });

  await form.getByLabel("Vendor").fill("Up and Down Example");
  await form.getByRole("combobox", { name: "Area of work" }).click();
  await page.getByRole("option", { name: "Lifts" }).click();
  await form.getByLabel("First day", { exact: true }).fill("2027-01-01");
  await form.getByLabel("Last day", { exact: true }).fill("2099-12-31");
  await form.getByRole("button", { name: "Save" }).click();

  await expect(form).toHaveCount(0);
  await expect(panel.getByText(`Confirmed by ${agent.name}`)).toBeVisible();
  await expect(panel.getByText("Still missing")).toHaveCount(0);

  await panel.getByRole("button", { name: "Mark ended" }).click();
  await page
    .getByRole("dialog", { name: "Mark this contract ended?" })
    .getByRole("button", { name: "Mark ended" })
    .click();
  await expect(panel.getByRole("button", { name: "Mark ended" })).toHaveCount(0);

  await page.reload();
  await expect(rowOf(page, "Lift contract")).toContainText("Ended");
  await expect(rowOf(page, "Lift contract")).toContainText("Up and Down Example");
});

test("[FILES]: a council member can correct a contract, but not its dates or its end", async ({
  page,
}) => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedFile({ teamId: team.id, name: "Lift contract", endsOn: "2099-12-31" });
  await openFiles(page, council.email);
  await rowOf(page, "Lift contract").click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByText("Not confirmed")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Confirm" })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Mark ended" })).toHaveCount(0);

  await panel.getByRole("button", { name: "Edit" }).click();

  const form = page.getByRole("dialog", { name: "Edit file" });

  await expect(form.getByLabel("First day")).toHaveCount(0);
  await form.getByLabel("Name").fill("Lift maintenance");
  await form.getByRole("button", { name: "Save" }).click();

  await expect(rowOf(page, "Lift maintenance")).toBeVisible();
});

test("[FILES]: a council member uploads a PDF, and anything else is refused", async ({ page }) => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const pdf = fs.readFileSync(EXAMPLE_PDF_PATH);

  await apiSignin({ page, email: council.email, redirectPath: "/files" });
  await waitForHydration(page, 'input[aria-label="Search files"]');

  await page.locator("input[type=file]").setInputFiles([
    { name: "Council minutes.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Notes.txt", mimeType: "text/plain", buffer: Buffer.from("Not a PDF") },
  ]);

  await expect(page.getByText("Notes.txt: Only PDFs can be uploaded")).toBeVisible();
  await rowOf(page, "Council minutes").click();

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
  await expect(panel.getByText("Still missing")).toHaveCount(0);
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
  await waitForHydration(page, 'input[aria-label="Search files"]');

  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);

  await expect(rowOf(page, "example")).toBeVisible({ timeout: 15_000 });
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
  await waitForHydration(page, 'input[aria-label="Search files"]');
  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);
  await rowOf(page, "example").click();

  const panel = page.getByRole("dialog", { name: "example" });

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await panel.getByRole("button", { name: "Request signatures" }).click();
  await page.waitForURL(EDITOR_PATH);
  await expect(page.getByText("Recipients").first()).toBeVisible();

  await page.goto("/files");
  await waitForHydration(page, "tbody tr");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await rowOf(page, "example").click();
  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("link", { name: "Continue draft" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Request signatures" })).toHaveCount(0);
});

test("[FILES]: two people asking for signatures on one file at once start one request", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, 'input[aria-label="Search files"]');
  await page.locator("input[type=file]").setInputFiles(EXAMPLE_PDF_PATH);
  await expect(rowOf(page, "example")).toBeVisible();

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

test("[FILES]: sealing a contract signs its file, and sealing it again shows the newer PDF", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser();
  const contract = await seedPendingDocument(admin, team.id, [seedTestEmail()]);
  const { fileId } = contract.envelopeItems[0];

  await db.delete(fields).where(eq(fields.envelopeId, contract.id));
  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
    })
    .where(eq(recipients.envelopeId, contract.id));
  await apiSignin({ page, email: admin.email });

  const seal = async () => {
    const result = await callFate(page, {
      kind: "mutation",
      name: "adminDocument.reseal",
      input: {
        id: contract.id,
      },
      select: ["id"],
    });

    expect(result.ok).toBe(true);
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

  await rowOf(page, "Lift contract").click();

  const signed = page.getByRole("dialog", { name: "Lift contract" });

  await signed.locator("label").filter({ hasText: "Details" }).click();
  await expect(signed.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(signed.getByRole("button", { name: "Delete" })).toHaveCount(0);

  await rowOf(page, "Old minutes").getByRole("button").click();
  await page
    .getByRole("dialog", { name: "Old minutes" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete" })
    .click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(rowOf(page, "Old minutes")).toHaveCount(0);

  await page.getByRole("button", { name: "Trash" }).click();

  const trash = page.getByRole("dialog", { name: "Trash" });

  await expect(trash.getByText(`Deleted by ${agent.name}`)).toBeVisible();
  await trash.getByRole("button", { name: "Restore Old minutes" }).click();
  await expect(trash.getByText("The trash is empty")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Old minutes" })).toHaveCount(0);
  await trash.getByRole("button", { name: "Close" }).click();
  await expect(rowOf(page, "Old minutes")).toBeVisible();

  await page.reload();
  await expect(rowOf(page, "Old minutes")).toBeVisible();
});
