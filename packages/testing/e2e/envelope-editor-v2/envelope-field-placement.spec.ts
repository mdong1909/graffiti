import { addMyselfAsSigner, openDocumentEnvelopeEditor } from "../fixtures/envelope-editor";
import {
  getKonvaElementCountForPage,
  getKonvaTransformerNodeCountForPage,
} from "../fixtures/konva";
import { getCanvasBox } from "../fixtures/page-canvas";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

const countFields = async (page: Page) =>
  await getKonvaElementCountForPage(page, 1, ".field-group");

const getFieldButton = (page: Page, name: string) =>
  page.getByRole("complementary", { name: "Fields" }).getByRole("button", { name, exact: true });

const getCenter = async (page: Page, name: string) => {
  const box = await getFieldButton(page, name).boundingBox();

  if (!box) {
    throw new Error(`The ${name} button is not shown`);
  }

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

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
