import { db } from "@db/client";
import { fields } from "@db/schema/index";
import { eq } from "drizzle-orm";

import {
  addMyselfAsSigner,
  clickAddSignerButton,
  closeManageSigners,
  openDocumentEnvelopeEditor,
  openManageSigners,
  placeFieldOnCanvas,
  setRecipientEmail,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import {
  getKonvaElementCountForPage,
  getKonvaTransformerNodeCountForPage,
} from "../fixtures/konva";
import { getCanvasBox, getPageCanvas, waitForEditorAutosave } from "../fixtures/page-canvas";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const countFields = async (page: Page) =>
  await getKonvaElementCountForPage(page, 1, ".field-group");

const countSavedFields = async ({ envelopeId }: TEnvelopeEditorSurface) =>
  await db.$count(fields, eq(fields.envelopeId, envelopeId));

const getFieldButton = (page: Page, name: string) =>
  page.getByRole("complementary", { name: "Fields" }).getByRole("button", { name, exact: true });

const getCenter = async (page: Page, name: string) => {
  const box = await getFieldButton(page, name).boundingBox();

  if (!box) {
    throw new Error(`The ${name} button is not shown`);
  }

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a field is dragged from the panel onto the page, and left out when dropped beside it", async ({
  page,
}) => {
  const surface = await openDocumentEnvelopeEditor(page);
  await addMyselfAsSigner(page);

  const button = await getCenter(page, "Signature");
  const canvas = await getCanvasBox(page);

  await page.mouse.move(button.x, button.y);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 200, canvas.y + 200, { steps: 5 });
  await page.mouse.up();

  await expect.poll(async () => await countFields(page)).toBe(1);
  await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(1);

  await page.mouse.move(button.x, button.y);
  await page.mouse.down();
  await page.mouse.move(button.x, button.y + 200, { steps: 5 });
  await page.mouse.up();

  await waitForEditorAutosave(surface);
  expect(await countFields(page)).toBe(1);
  expect(await countSavedFields(surface)).toBe(1);
});

test("a field is placed from the keyboard, and Escape puts a picked one back", async ({ page }) => {
  await openDocumentEnvelopeEditor(page);
  await addMyselfAsSigner(page);
  // The PDF can still be loading, with no page to place a field on.
  await expect(getPageCanvas(page)).toBeVisible();

  await getFieldButton(page, "Text").focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => await countFields(page)).toBe(1);

  await getFieldButton(page, "Signature").click();
  await page.keyboard.press("Escape");

  const canvas = await getCanvasBox(page);
  await page.mouse.click(canvas.x + 400, canvas.y + 120);

  expect(await countFields(page)).toBe(1);
});

test("a field placed while a removed signer is being saved is kept", async ({ page }) => {
  const surface = await openDocumentEnvelopeEditor(page);

  await openManageSigners(page);
  await setRecipientEmail(page, 0, "stays@test.graffiti.test");
  await clickAddSignerButton(page);
  await setRecipientEmail(page, 1, "leaves@test.graffiti.test");
  await closeManageSigners(page);

  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  const held = page.waitForRequest((request) =>
    (request.postData() ?? "").includes('"envelope.setRecipients"'),
  );

  await page.route("**/fate", async (route) => {
    if ((route.request().postData() ?? "").includes('"envelope.setRecipients"')) {
      await released;
    }

    await route.continue();
  });

  await openManageSigners(page);
  await page.getByTestId("remove-signer-button").nth(1).click();
  await page.keyboard.press("Escape");
  await held;

  await placeFieldOnCanvas(page, "Signature", { x: 200, y: 200 });
  release();

  await waitForEditorAutosave(surface);
  expect(await countFields(page)).toBe(1);
  await expect.poll(async () => await countSavedFields(surface)).toBe(1);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("signers, fields and sending all fit, with fields placed by tapping or dragging", async ({
    page,
  }) => {
    await openDocumentEnvelopeEditor(page);
    await addMyselfAsSigner(page);

    const canvas = await getCanvasBox(page);

    await getFieldButton(page, "Signature").tap();
    await page.touchscreen.tap(canvas.x + 120, canvas.y + 100);
    await expect.poll(async () => await countFields(page)).toBe(1);

    // Dragged with a finger, which Playwright can only do through the browser's own protocol.
    const cdp = await page.context().newCDPSession(page);
    const from = await getCenter(page, "Initials");
    const to = { x: canvas.x + 200, y: canvas.y + 250 };

    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });

    for (const step of [0.1, 0.4, 0.7, 1]) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: from.x + (to.x - from.x) * step, y: from.y + (to.y - from.y) * step }],
      });
    }

    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => await countFields(page)).toBe(2);

    // Tapping a field selects it, which is how it's moved, changed or removed.
    await page.touchscreen.tap(canvas.x + 300, canvas.y + 400);
    await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(0);
    await page.touchscreen.tap(canvas.x + 120, canvas.y + 100);
    await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(1);

    await expect(page.getByRole("button", { name: "Request signatures" })).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
});
