import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  openDocumentEnvelopeEditor,
} from "../fixtures/envelope-editor";
import { getKonvaTransformerNodeCountForPage } from "../fixtures/konva";
import {
  expectActionBarBelowSelection,
  getCanvasBox,
  getPageCanvas,
  getTransformerAnchorPosition,
  interactWithCanvasPastActionBar,
} from "../fixtures/page-canvas";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/**
 * Konva moves and resizes its nodes in place, so the action bar has to follow
 * the canvas rather than React state.
 */

const ITEM_POSITION = { x: 200, y: 200 };

const drag = async (page: Page, from: { x: number; y: number }, by: { x: number; y: number }) => {
  await interactWithCanvasPastActionBar(page, async () => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 10 });
    await page.mouse.up();
  });
};

const expectActionBarFollowsSelection = async (page: Page) => {
  await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(1);
  await expectActionBarBelowSelection(page);

  await drag(page, await getTransformerAnchorPosition(page, "bottom-right"), { x: 120, y: 150 });
  await expectActionBarBelowSelection(page);

  const canvas = await getCanvasBox(page);

  await drag(
    page,
    { x: canvas.x + ITEM_POSITION.x, y: canvas.y + ITEM_POSITION.y },
    { x: 60, y: 180 },
  );
  await expectActionBarBelowSelection(page);
};

test("the action bar follows a resized and moved field", async ({ page }) => {
  await openDocumentEnvelopeEditor(page);
  await clickAddMyselfButton(page);
  await clickEnvelopeEditorStep(page, "addFields");
  await expect(getPageCanvas(page)).toBeVisible();

  await page.getByRole("button", { name: "Signature", exact: true }).click();
  await getPageCanvas(page).click({ position: ITEM_POSITION });

  await expectActionBarFollowsSelection(page);
});

test("a field resized past the page edge stops at the edge", async ({ page }) => {
  await openDocumentEnvelopeEditor(page);
  await clickAddMyselfButton(page);
  await clickEnvelopeEditorStep(page, "addFields");
  await expect(getPageCanvas(page)).toBeVisible();

  await page.getByRole("button", { name: "Signature", exact: true }).click();
  await getPageCanvas(page).click({ position: ITEM_POSITION });
  await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(1);

  const canvas = await getCanvasBox(page);
  const handle = await getTransformerAnchorPosition(page, "middle-right");

  await drag(page, handle, { x: canvas.x + canvas.width + 40 - handle.x, y: 0 });

  const edge = await getTransformerAnchorPosition(page, "middle-right");

  expect(Math.abs(edge.x - (canvas.x + canvas.width))).toBeLessThan(2);
});
