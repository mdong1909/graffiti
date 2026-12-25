import {
  addMyselfAsSigner,
  openDocumentEnvelopeEditor,
  placeFieldOnCanvas,
} from "../fixtures/envelope-editor";
import { getKonvaTransformerNodeCountForPage } from "../fixtures/konva";
import { getCanvasBox } from "../fixtures/page-canvas";
import { expect, test } from "../fixtures/test";

test("dragging over a field selects it in a browser without TouchEvent, like Safari on a Mac", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "TouchEvent");
  });

  await openDocumentEnvelopeEditor(page);
  await addMyselfAsSigner(page);
  await placeFieldOnCanvas(page, "Signature", { x: 200, y: 200 });

  const canvas = await getCanvasBox(page);

  await page.mouse.click(canvas.x + 500, canvas.y + 400);
  await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(0);

  await page.mouse.move(canvas.x + 80, canvas.y + 120);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 320, canvas.y + 280, { steps: 5 });
  await page.mouse.up();

  await expect.poll(async () => await getKonvaTransformerNodeCountForPage(page, 1)).toBe(1);
});
