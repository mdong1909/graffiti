import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { db } from "@db/client";
import { fields, recipients, documentAuditLogs } from "@db/schema/index";
import { seedTeamMembers } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { PDF, rgb } from "@libpdf/core";
import { eq } from "drizzle-orm";

import { apiSignin } from "../e2e/fixtures/authentication";
import {
  getDevInboxLink,
  getDevInboxHtml,
  waitForDevInboxMessage,
  getDevInboxRawMessage,
} from "../e2e/fixtures/dev-inbox";
import { showFileDetails } from "../e2e/fixtures/documents";
import {
  openManageSigners,
  closeManageSigners,
  clickAddSignerButton,
  setRecipientName,
  setRecipientEmail,
  placeFieldOnCanvas,
} from "../e2e/fixtures/envelope-editor";
import {
  clickSigningField,
  waitForSigningCanvas,
  setupTypedSignature,
  insertSigningFields,
  getCompleteButton,
} from "../e2e/fixtures/envelope-signing";
import { findOpenContractId } from "../e2e/fixtures/file-paths";
import { test, expect } from "../e2e/fixtures/test";
import { createShoot, makeEmail, showEmail } from "./capture";

const shoot = createShoot("multi-review");

test("a member and two guests sign the same contract", async ({ page, browser }) => {
  const { user, team } = await seedUser({ name: "Alex Chen" });
  const people = ["Sam Park", "Jordan Lee", "Maya Tan"].map((name) => ({
    name,
    email: makeEmail(name.toLowerCase().replace(" ", ".")),
  }));
  await seedTeamMembers({
    estateId: team.id,
    members: [{ ...people[0], role: EstateMemberRole.COUNCIL }],
  });
  const title = "Garden service agreement";
  const pdf = PDF.create(),
    sheet = pdf.addPage({ size: "letter" });
  const line = (x: number, y: number, size: number, text: string) =>
    sheet.drawText(text, { x, y, size, color: rgb(0.08, 0.22, 0.19) });
  line(42, 738, 11, "HARBOUR VIEW     /     NONBINDING SAMPLE");
  line(42, 690, 26, title);
  line(42, 650, 13, "The team will inspect the garden weekly and record any repairs.");
  line(42, 626, 12, "This demonstration creates no obligations or payment duties.");
  for (const [i, p] of people.entries()) {
    const y = 555 - 155 * i;
    line(42, y, 15, p.name);
    line(42, y - 27, 10, "SIGNATURE");
    line(275, y - 27, 10, "INITIALS");
    line(424, y - 27, 10, "DATE SIGNED");
  }
  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await expect(page.getByRole("button", { name: "Upload" })).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles({
    name: title + ".pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.getByRole("article", { name: title }).click();
  await page.getByRole("button", { name: "Request signatures" }).click();
  await page.waitForURL(/\/edit/);
  const envelopeId = await findOpenContractId(page.url());
  await openManageSigners(page);
  for (const [i, p] of people.entries()) {
    if (i) {
      await clickAddSignerButton(page);
    }
    await setRecipientEmail(page, i, p.email);
    await setRecipientName(page, i, p.name);
  }
  await page.keyboard.press("Tab");
  await shoot(page, "signers");
  await closeManageSigners(page);
  for (const [i, p] of people.entries()) {
    const who = page.getByRole("button", { name: /^Fields for / });
    if ((await who.getAttribute("aria-label")) !== "Fields for " + p.name) {
      if (i === 0) {
        await who.click();
        await page.getByRole("menuitem", { name: p.name }).click();
      } else {
        await page.getByRole("button", { name: "Next signer, " + p.name }).click();
      }
    }
    await expect(who).toHaveAccessibleName("Fields for " + p.name);
    const box = assertFound(
      await page.locator(".konva-container canvas").first().boundingBox(),
      "page canvas",
    );
    const at = (x: number) => ({
      x: (box.width * x) / 612,
      y: (box.height * (310 + i * 155)) / 792,
    });
    await placeFieldOnCanvas(page, "Signature", at(118));
    await placeFieldOnCanvas(page, "Initials", at(297));
    await placeFieldOnCanvas(page, "Date signed Auto", at(482));
  }
  const request = page.getByRole("button", { name: "Request signatures" });
  await expect(request).toBeEnabled();
  await shoot(page, "placed");
  await request.click();
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(send).toBeEnabled();
  await expect(page.getByText("Signature · Initials · Date (auto)")).toHaveCount(3);
  await shoot(page, "send");
  await send.click();
  await page.waitForURL(/files.*file=/);
  const rows = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
    with: { fields: true },
  });
  expect(rows).toHaveLength(3);
  const mail = await page.context().newPage();
  const sessions = [];
  for (const [i, p] of people.entries()) {
    const recipient = assertFound(
      rows.find((row) => row.email === p.email),
      "invited signer",
    );
    expect(recipient.fields.map((f) => f.type).sort()).toEqual(["DATE", "INITIALS", "SIGNATURE"]);
    const invite = await getDevInboxLink({ to: p.email, pathIncludes: "/sign/" });
    const onPhone = i === 2;
    const ctx = await browser.newContext({
      hasTouch: onPhone,
      isMobile: onPhone,
      viewport: onPhone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });
    const tab = await ctx.newPage();
    sessions.push(tab);
    await tab.goto(invite);
    if (i === 0) {
      await expect(tab.getByText("Sign in to open this document")).toBeVisible();
      await shoot(tab, "auth");
      await apiSignin({ page: tab, email: p.email, redirectPath: new URL(invite).pathname });
    }
    const canvas = await waitForSigningCanvas(tab);
    if (i === 1) {
      await shoot(tab, "guest");
    }
    if (onPhone) {
      const signature = assertFound(
        recipient.fields.find((field) => field.type === "SIGNATURE"),
        "signature",
      );
      await clickSigningField(canvas, signature);
      await tab.getByRole("tab", { name: "Type" }).click();
      await tab.getByRole("button", { name: "Place signature" }).click();
      await insertSigningFields(
        tab,
        canvas,
        recipient.fields.filter((field) => field.type !== "SIGNATURE"),
      );
    } else {
      await setupTypedSignature(tab, p.name);
      await insertSigningFields(tab, canvas, recipient.fields);
    }
    await getCompleteButton(tab).click();
    const dialog = tab.getByRole("dialog");
    await expect(dialog.getByText(p.email, { exact: false })).toBeVisible();
    if (i === 1) {
      await shoot(tab, "review");
    }
    await dialog.getByRole("button", { name: "Sign document" }).click();
    await tab.waitForURL(/\/complete$/);
    if (i < 2) {
      await expect(tab.getByText("Waiting for others to sign")).toBeVisible();
      if (i === 0) {
        await shoot(tab, "waiting");
      }
    }
  }
  const last = sessions[2];
  const download = last.getByRole("button", { name: "Download PDF" });
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await shoot(last, "done");
  const [file] = await Promise.all([last.waitForEvent("download"), download.click()]);
  const bytes = await readFile(await file.path());
  await test.info().attach("Signed sample", { body: bytes, contentType: "application/pdf" });
  const hash = createHash("sha256").update(bytes).digest("hex");
  const audit = await db.query.documentAuditLogs.findMany({
    where: eq(documentAuditLogs.envelopeId, envelopeId),
  });
  expect(JSON.stringify(audit)).toContain(hash);
  const placed = await db.query.fields.findMany({ where: eq(fields.envelopeId, envelopeId) });
  expect(placed.filter((f) => f.inserted)).toHaveLength(9);
  for (const [index, to] of [user.email, ...people.map((p) => p.email)].entries()) {
    const filter = { to, subject: "Signed · " + title };
    const url = await getDevInboxLink({ ...filter, pathIncludes: "/download/signed" });
    const response = await (index ? sessions[index - 1] : page).request.get(url);
    expect(response.ok()).toBeTruthy();
    expect(
      createHash("sha256")
        .update(await response.body())
        .digest("hex"),
    ).toBe(hash);
    const raw = await getDevInboxRawMessage((await waitForDevInboxMessage(filter)).id);
    expect(raw.replaceAll(/\s/g, "").includes(bytes.toString("base64"))).toBeTruthy();
  }
  await showEmail(
    mail,
    await getDevInboxHtml({ to: people[1].email, subject: "Signed · " + title }),
  );
  await shoot(mail, "receipt");
  await page.reload();
  await showFileDetails(page);
  await expect(page.getByRole("button", { name: "Audit certificate" })).toBeVisible();
  await shoot(page, "history");
  for (const tab of sessions) {
    await tab.context().close();
  }
});
