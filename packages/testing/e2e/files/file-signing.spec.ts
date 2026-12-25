import { db } from "@db/client";
import { envelopeItems, envelopes, recipients } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { DocumentStatus, SigningStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { findFilePath } from "../fixtures/file-paths";
import { waitForHydration } from "../fixtures/hydration";
import { getKonvaElementCountForPage } from "../fixtures/konva";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const seedRequest = async () => {
  const { user: owner, team } = await seedUser();
  const { user: signer } = await seedUser();

  const envelope = await seedPendingDocument(owner, team.id, [signer], {
    createDocumentOptions: { title: "Roof repairs" },
  });

  return { owner, signer, team, envelope };
};

const openPanel = async (page: Page, email: string) => {
  await apiSignin({ page, email, redirectPath: "/" });
  await waitForHydration(page, "main h1");
  // A file that needs nothing is a tile, and one refused is a pile of its own.
  await page.locator("main [data-opens-file]").filter({ hasText: "Roof repairs" }).click();

  const panel = page.getByRole("dialog", { name: "Roof repairs" });

  await panel.locator("label").filter({ hasText: "Details" }).click();

  return panel;
};

test("[FILES]: a request is cancelled from its file's panel, which Esc leaves open behind the dialog", async ({
  page,
}) => {
  const { owner, signer } = await seedRequest();
  const panel = await openPanel(page, owner.email);
  const confirmation = page.getByRole("dialog", { name: "Are you sure?" });
  const openCancel = async () => {
    await panel.getByLabel("More actions").click();
    await page.getByRole("menuitem", { name: "Cancel" }).click();
    await expect(confirmation).toBeVisible();
  };

  await expect(panel.getByText(signer.email)).toBeVisible();

  await openCancel();
  await page.keyboard.press("Escape");
  await expect(confirmation).toHaveCount(0);
  await expect(panel).toBeVisible();

  await openCancel();
  await confirmation.getByRole("button", { name: "Cancel document" }).click();
  await expect(confirmation).toHaveCount(0);

  // The file can be asked about again, and the panel knows without a reload.
  await expect(panel.getByRole("button", { name: "Request signatures" })).toBeVisible();
});

test("[FILES]: a reminder sent from the panel shows in its activity without a reload", async ({
  page,
}) => {
  const { owner, signer } = await seedRequest();
  const panel = await openPanel(page, owner.email);
  const reminder = panel.getByText(`You resent an email to ${signer.email}`);

  await expect(panel.getByText("No recent activity")).toBeVisible();

  await panel.getByLabel("More actions").click();
  await page.getByRole("menuitem", { name: "Resend" }).click();
  await page.getByLabel(signer.email).click();
  await page.getByRole("button", { name: "Send reminder" }).click();

  await expect(reminder).toBeVisible();
});

test("[FILES]: reading why a signer refused leaves the panel open", async ({ page }) => {
  const { owner, envelope } = await seedRequest();

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "The price is wrong",
    })
    .where(eq(recipients.envelopeId, envelope.id));
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
    })
    .where(eq(envelopes.id, envelope.id));

  const panel = await openPanel(page, owner.email);
  const reason = page.getByText("The price is wrong");

  await panel.getByRole("button", { name: "Rejected" }).click();
  await reason.click();

  await expect(reason).toBeVisible();
  await expect(panel).toBeVisible();
});

test("[FILES]: a council member sees who signs a file, without their link or a way to change it", async ({
  page,
}) => {
  const { signer, team } = await seedRequest();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
  const panel = await openPanel(page, council.email);

  await expect(panel.getByText(signer.email)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Copy" })).toHaveCount(0);

  await panel.getByLabel("More actions").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Download", "Audit Logs"]);
});

test("[FILES]: a file sent again after a refusal shows both requests", async ({ page }) => {
  const { owner, team, envelope } = await seedRequest();
  const again = await seedPendingDocument(owner, team.id, ["second@vendor.test"]);
  const [{ fileId }] = envelope.envelopeItems;

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "The price is wrong",
    })
    .where(eq(recipients.envelopeId, envelope.id));
  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
      createdAt: new Date("2026-01-01"),
    })
    .where(eq(envelopes.id, envelope.id));
  await db
    .update(envelopeItems)
    .set({
      fileId,
    })
    .where(eq(envelopeItems.envelopeId, again.id));

  const panel = await openPanel(page, owner.email);
  const earlier = panel.locator("section").filter({
    has: page.getByRole("heading", { name: "Earlier requests" }),
  });

  await expect(panel.getByText("second@vendor.test")).toBeVisible();
  await earlier.getByRole("button", { name: "Rejected" }).click();
  await expect(page.getByText("The price is wrong")).toBeVisible();
  await page.keyboard.press("Escape");

  await earlier.getByRole("button", { name: "Audit logs of this request" }).click();
  await expect(page.getByRole("dialog", { name: "Audit logs" })).toContainText(envelope.id);
});

test("[FILES]: the panel draws the fields a signer still has to fill in", async ({ page }) => {
  const { owner, envelope } = await seedRequest();

  await apiSignin({ page, email: owner.email, redirectPath: await findFilePath(envelope.id) });
  await expect(page.locator(".konva-container canvas").first()).toBeVisible({ timeout: 30_000 });

  await expect.poll(async () => await getKonvaElementCountForPage(page, 1, ".field-group")).toBe(1);
});
