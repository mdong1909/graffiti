import type { Page } from "@playwright/test";

import { setupTypedSignature } from "./envelope-signing";
import { waitForHydration } from "./hydration";

/**
 * Will open the signature pad dialog and sign it.
 */
export const signSignaturePad = async (page: Page) => {
  await waitForHydration(page, '[data-testid="signature-pad-dialog-button"]');
  await setupTypedSignature(page);
};
