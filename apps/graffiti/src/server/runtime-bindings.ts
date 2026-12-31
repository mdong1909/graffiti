import { createAssetFontSource } from "@graffiti/pdf-canvas/src/fonts";
import { setBrowserBinding } from "@graffiti/server/browser/browser-run.ts";
import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { setPdfFontSource } from "@graffiti/server/pdf/fonts.ts";

type WorkerBindings = {
  IMAGES: Parameters<typeof setImagesBinding>[0];
  /** Missing where the platform has no Browser Run. */
  BROWSER?: Parameters<typeof setBrowserBinding>[0];
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
};

// Static assets ignore the host of the request they are given, but `vp dev` runs the request through
// Vite's host check, which answers 403 to any host other than localhost.
const ASSET_ORIGIN = "http://localhost";

/**
 * Hands packages the bindings a render needs: the Images binding and the font files in static
 * assets, and the browser that reads PDFs nobody's browser read. A workflow has no request, so it passes its own `env`.
 */
export const applyWorkerBindings = (bindings: WorkerBindings) => {
  setImagesBinding(bindings.IMAGES);
  setBrowserBinding(bindings.BROWSER);

  setPdfFontSource(
    createAssetFontSource((path) =>
      bindings.ASSETS.fetch(new Request(new URL(path, ASSET_ORIGIN))),
    ),
  );
};
