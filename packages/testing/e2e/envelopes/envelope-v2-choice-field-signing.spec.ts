import { FieldType } from "@graffiti/shared/records/enums.ts";

import { apiSeedPendingDocument } from "../fixtures/api-seeds";
import { getKonvaNodeClientRectForPage, isKonvaNodeVisibleForPage } from "../fixtures/konva";
import { getCanvasBox, getPageCanvas } from "../fixtures/page-canvas";
import type { APIRequestContext, Page } from "../fixtures/test";
import { expect, test } from "../fixtures/test";

/**
 * Points on the 16-unit grid that each mark is drawn on. The strokes of both marks cross or overlap at `onMark`, which
 * is wide enough to be hit at any sub-pixel alignment.
 */
const MARKS = [
  { mark: undefined, name: "check mark", onMark: { x: 7, y: 11 } },
  { mark: "x", name: "X", onMark: { x: 8, y: 8 } },
];

const BESIDE_MARK = { x: 8, y: 2 };

/**
 * A ticked option draws its mark on top of its box. Konva only counts a click
 * when the press and the release land on the same shape, so a press on the
 * mark that slid off it before the release used to do nothing.
 */
test.describe("V2 envelope checkbox signing", () => {
  for (const { mark, name, onMark } of MARKS) {
    test(`a ticked option unticks when pressed on its ${name} and released beside it`, async ({
      page,
      request,
    }) => {
      const token = await seedCheckboxDocument(request, mark);

      await openSigningPage(page, token);

      const square = await getKonvaNodeClientRectForPage(page, 1, "#checkbox-square-0");

      const at = ({ x, y }: CanvasPoint) => ({
        x: square.x + (x / 16) * square.width,
        y: square.y + (y / 16) * square.height,
      });

      await getPageCanvas(page).click({ position: at(onMark) });
      await expect
        .poll(() => isKonvaNodeVisibleForPage(page, 1, "#checkbox-checkmark-0"))
        .toBe(true);

      await pressAndRelease(page, at(onMark), at(BESIDE_MARK));
      await expect
        .poll(() => isKonvaNodeVisibleForPage(page, 1, "#checkbox-checkmark-0"))
        .toBe(false);
    });
  }
});

const seedCheckboxDocument = async (request: APIRequestContext, mark?: string) => {
  const { distributeResult } = await apiSeedPendingDocument({
    recipients: [{ email: "signer-choice@test.graffiti.test", name: "Choice Signer" }],
    fieldsPerRecipient: [
      [
        { type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 },
        {
          type: FieldType.CHECKBOX,
          page: 1,
          positionX: 10,
          positionY: 25,
          width: 40,
          height: 12,
          fieldMeta: {
            type: "checkbox",
            mark,
            values: [
              { id: 1, value: "Check A" },
              { id: 2, value: "Check B" },
            ],
          },
        },
      ],
    ],
  });

  return distributeResult.recipients[0].token;
};

const openSigningPage = async (page: Page, token: string) => {
  await page.goto(`/sign/${token}`);

  await expect(page.locator("img[data-page-number]").first()).toBeVisible({ timeout: 30_000 });
  await expect(getPageCanvas(page)).toBeVisible({ timeout: 30_000 });
};

const pressAndRelease = async (page: Page, press: CanvasPoint, release: CanvasPoint) => {
  const canvasBox = await getCanvasBox(page);

  await page.mouse.move(canvasBox.x + press.x, canvasBox.y + press.y);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + release.x, canvasBox.y + release.y);
  await page.mouse.up();
};

type CanvasPoint = {
  x: number;
  y: number;
};
