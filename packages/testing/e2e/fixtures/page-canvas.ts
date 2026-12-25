import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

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
