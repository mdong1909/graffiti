import { readFile } from "node:fs/promises";
import path from "node:path";

import type { FontSource } from "@graffiti/pdf-canvas/index";

const FONTS_DIRECTORY = path.join(import.meta.dirname, "../../../../apps/graffiti/public/fonts");

/**
 * Reads the app's fonts from disk for unit tests, which run on Node. The Worker fetches the same
 * files through static assets.
 */
export const testFontSource: FontSource = {
  load: async (file) => new Uint8Array(await readFile(path.join(FONTS_DIRECTORY, file))),
};
