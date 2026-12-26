// Not the package's index, which loads the whole PDF library: the Worker loads this file each time it starts.
import { withFonts } from "@graffiti/pdf-canvas/src/fonts";
import type { FontSource } from "@graffiti/pdf-canvas/src/fonts";

let fontSource: FontSource | undefined;

/**
 * The app's middleware hands over a source that fetches `public/fonts` through static assets, so
 * packages never import `void/*`.
 */
export const setPdfFontSource = (source: FontSource) => {
  fontSource = source;
};

// Looked up when a face is first needed, so a render that draws no text needs no source.
const injectedFontSource: FontSource = {
  load: async (file) => {
    if (!fontSource) {
      throw new Error(
        "The PDF font source is not set. Call setPdfFontSource() from the app middleware.",
      );
    }

    return await fontSource.load(file);
  },
};

/**
 * Faces load the first time a render needs them, so the render runs again after each load and must
 * not have side effects outside what it returns.
 */
export const withPdfFonts = async <T>(render: () => Promise<T> | T): Promise<T> => {
  return await withFonts(injectedFontSource, render);
};

/**
 * The bytes of one file in `public/fonts`, through the same source the renderer uses.
 */
export const loadPdfFontFile = async (file: string) => await injectedFontSource.load(file);
