import fs from 'node:fs/promises';
import path from 'node:path';
import type { FontSource } from '@graffiti/pdf-canvas';
import { withFonts } from '@graffiti/pdf-canvas';

const nodeFontSource: FontSource = {
  load: async (file) => {
    return new Uint8Array(await fs.readFile(path.join(process.cwd(), 'public/fonts', file)));
  },
};

/**
 * Faces load the first time a render needs them, so the render runs again after each load and must
 * not have side effects outside what it returns.
 */
export const withPdfFonts = async <T>(render: () => Promise<T> | T): Promise<T> => {
  return await withFonts(nodeFontSource, render);
};
