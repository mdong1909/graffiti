import type { Page } from "@playwright/test";
import type Konva from "konva";

export const getKonvaElementCountForPage = async (
  page: Page,
  pageNumber: number,
  elementSelector: string,
) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  return await page.evaluate(
    ({ pageNumber, elementSelector }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const pageOne = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);

      return pageOne?.find(elementSelector).length || 0;
    },
    { pageNumber, elementSelector },
  );
};

/**
 * Returns how many field groups are currently attached to the page's Konva
 * transformer, i.e. the size of the active canvas selection. Used to assert
 * multi-select behaviour (marquee drag and Shift+click).
 */
export const getKonvaTransformerNodeCountForPage = async (page: Page, pageNumber: number) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  return await page.evaluate(
    ({ pageNumber }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);

      if (!stage) {
        return 0;
      }

      const transformer = stage.find("Transformer")[0];

      if (!transformer) {
        return 0;
      }

      return (transformer as Konva.Transformer).nodes().length;
    },
    { pageNumber },
  );
};

/**
 * Returns a Konva node's bounding box in canvas pixels, so it can be clicked
 * through Playwright's mouse.
 */
export const getKonvaNodeClientRectForPage = async (
  page: Page,
  pageNumber: number,
  selector: string,
) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  return await page.evaluate(
    ({ pageNumber, selector }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);
      const node = stage?.findOne(selector);

      if (!node) {
        throw new Error(`Konva node ${selector} not found on page ${pageNumber}`);
      }

      return node.getClientRect({ skipStroke: true });
    },
    { pageNumber, selector },
  );
};

export const isKonvaNodeVisibleForPage = async (
  page: Page,
  pageNumber: number,
  selector: string,
) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  return await page.evaluate(
    ({ pageNumber, selector }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);

      return stage?.findOne(selector)?.visible() ?? null;
    },
    { pageNumber, selector },
  );
};

/**
 * Fires a pointerclick on a specific checkbox option inside a field rendered on
 * the signing page canvas, which the signer page renderer treats as the option being clicked.
 *
 * Options are located by the internal index attribute the renderer attaches to each option shape.
 */
export const clickKonvaFieldOption = async (
  page: Page,
  pageNumber: number,
  fieldId: string,
  optionIndex: number,
) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  const didFire = await page.evaluate(
    ({ pageNumber, fieldId, optionIndex }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);
      const fieldGroup = stage?.findOne(`#${fieldId}`);

      if (!fieldGroup || !(fieldGroup instanceof konva.Group)) {
        return false;
      }

      const optionNode = fieldGroup.find(
        (node: Konva.Node) => node.getAttr("internalCheckboxIndex") === optionIndex,
      )[0];

      if (!optionNode) {
        return false;
      }

      optionNode.fire("pointerclick", {}, true);

      return true;
    },
    { pageNumber, fieldId, optionIndex },
  );

  if (!didFire) {
    throw new Error(
      `Unable to find checkbox option ${optionIndex} for field ${fieldId} on page ${pageNumber}`,
    );
  }
};

/**
 * Returns the text a field renders on the page's canvas: its inserted value once
 * signed, otherwise its label or field type name.
 */
export const getKonvaFieldTextForPage = async (page: Page, pageNumber: number, fieldId: string) => {
  await page.locator(".konva-container canvas").first().waitFor({ state: "visible" });

  return await page.evaluate(
    ({ pageNumber, fieldId }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);

      return stage?.findOne<Konva.Text>(`#${fieldId}-text`)?.text() ?? null;
    },
    { pageNumber, fieldId },
  );
};

/**
 * How a field's background is currently drawn on the page's canvas. Every redraw of a field
 * creates a new rect, so a changed `rectId` means the field was redrawn.
 */
export const getKonvaFieldBackground = async (page: Page, pageNumber: number, fieldId: string) => {
  return await page.evaluate(
    ({ pageNumber, fieldId }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find((stage) => stage.attrs.id === `page-${pageNumber}`);
      const fieldGroup = stage?.findOne(`#${fieldId}`);

      if (!fieldGroup || !(fieldGroup instanceof konva.Group)) {
        return null;
      }

      const fieldRect = fieldGroup.findOne<Konva.Rect>(".field-rect");

      if (!fieldRect) {
        return null;
      }

      return {
        rectId: fieldRect._id,
        fill: fieldRect.fill(),
        stroke: fieldRect.stroke(),
        mouseEnterListenerCount: fieldGroup.eventListeners.mouseenter?.length ?? 0,
      };
    },
    { pageNumber, fieldId },
  );
};
