import fs from "node:fs";
import path from "node:path";

import { seedFile } from "@db/seed/files";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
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

  await panel.locator("label").filter({ hasText: "Details" }).click();
  await expect(panel.getByRole("definition").filter({ hasText: council.name })).toBeVisible();
  await expect(panel.getByText("Still missing")).toHaveCount(0);
});
