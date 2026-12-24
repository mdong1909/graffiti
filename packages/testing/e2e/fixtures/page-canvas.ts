import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type Konva from "konva";

import type { TEnvelopeEditorSurface } from "./envelope-editor";

export const getPageCanvas = (root: Page) => root.locator(".konva-container canvas").first();

export const getCanvasBox = async (root: Page) => {
  const canvasBox = await getPageCanvas(root).boundingBox();

  if (!canvasBox) {
    throw new Error("The page canvas is not rendered");
  }

  return canvasBox;
};

/**
 * Run a mouse interaction on the canvas with the floating action bar of the
 * current selection unable to intercept it.
 *
 * The bar hangs just below the selected field and sits above the canvas,
 * so a click there would press one of its buttons (e.g. Remove) rather than
 * reach the canvas.
 */
export const interactWithCanvasPastActionBar = async (
  root: Page,
  interaction: () => Promise<void>,
) => {
  const setActionBarPointerEvents = async (value: string) => {
    await root.evaluate((pointerEvents) => {
      for (const bar of document.querySelectorAll<HTMLElement>(
        '[data-testid="envelope-canvas-action-bar"]',
      )) {
        bar.style.pointerEvents = pointerEvents;
      }
    }, value);
  };

  await setActionBarPointerEvents("none");

  try {
    await interaction();
  } finally {
    await setActionBarPointerEvents("");
  }
};

/**
 * Expect the action bar to hang just below the selected items, centred on them.
 */
export const expectActionBarBelowSelection = async (root: Page, pageNumber = 1) => {
  await expect(root.getByTestId("envelope-canvas-action-bar")).toBeVisible();

  const getOffsetFromSelection = async () =>
    await root.evaluate(
      ({ pageNumber }) => {
        const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

        const stage = konva.stages.find(
          (currentStage) => currentStage.attrs.id === `page-${pageNumber}`,
        );
        const transformer = stage?.findOne("Transformer");
        const bar = document.querySelector('[data-testid="envelope-canvas-action-bar"]');

        if (!stage || !(transformer instanceof konva.Transformer) || !bar) {
          return null;
        }

        const rects = transformer
          .nodes()
          .map((node) => node.getClientRect({ skipStroke: true, skipShadow: true }));

        const left = Math.min(...rects.map((rect) => rect.x));
        const right = Math.max(...rects.map((rect) => rect.x + rect.width));
        const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));

        const page = stage.container().getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();

        return {
          below: Math.round(barRect.top - (page.top + bottom)),
          // Adding 0 turns -0 into 0, which `toEqual` tells apart.
          fromCentre:
            Math.round(barRect.left + barRect.width / 2 - (page.left + (left + right) / 2)) + 0,
        };
      },
      { pageNumber },
    );

  await expect.poll(getOffsetFromSelection).toEqual({ below: 5, fromCentre: 0 });
};

/**
 * The screen position of one of the selection's transformer anchors, e.g.
 * `bottom-right`, so it can be grabbed with the mouse.
 */
export const getTransformerAnchorPosition = async (
  root: Page,
  anchorName: string,
  pageNumber = 1,
) => {
  const canvasBox = await getPageCanvas(root).boundingBox();

  if (!canvasBox) {
    throw new Error("Canvas bounding box not available");
  }

  const anchor = await root.evaluate(
    ({ anchorName, pageNumber }) => {
      const konva: typeof Konva = (window as unknown as { Konva: typeof Konva }).Konva;

      const stage = konva.stages.find(
        (currentStage) => currentStage.attrs.id === `page-${pageNumber}`,
      );
      const node = stage?.findOne(`.${anchorName}`);

      if (!node) {
        throw new Error(`The selection has no ${anchorName} anchor`);
      }

      const rect = node.getClientRect();

      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    },
    { anchorName, pageNumber },
  );

  return { x: canvasBox.x + anchor.x, y: canvasBox.y + anchor.y };
};

/**
 * Wait for the editor's debounced autosave to flush, saves queued behind one in flight included.
 */
export const waitForEditorAutosave = async (surface: TEnvelopeEditorSurface) => {
  const editor = surface.root.getByTestId("envelope-editor");

  // An edit reaches the save queue a moment after the click that made it. An edit already saved shows no
  // pending save, so its absence is not a failure.
  await expect(editor)
    .toHaveAttribute("aria-busy", "true", { timeout: 500 })
    .catch(() => null);

  await expect(editor).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
};
