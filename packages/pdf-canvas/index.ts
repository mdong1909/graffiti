import type { PdfCanvas } from "./src/canvas";
import type { PdfImage } from "./src/image";

export { createPdfCanvas } from "./src/canvas";
export type { PdfCanvas } from "./src/canvas";
export { createPdfImage } from "./src/image";
export type { PdfImage } from "./src/image";
export { isFontNotLoadedError } from "./src/errors";
export type { FontNotLoadedError } from "./src/errors";
export { createAssetFontSource, setHarfbuzzWasm, withFonts } from "./src/fonts";
export type { AssetFetcher, FontSource } from "./src/fonts";
export { toPdfBytes } from "./src/to-pdf";

// Konva is typed against DOM elements, but on the server it runs on these objects, which implement
// the parts Konva uses. These are the only places the two type worlds meet.

export const pdfCanvasToDomCanvas = (canvas: PdfCanvas): HTMLCanvasElement => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- PdfCanvas implements what Konva reads from HTMLCanvasElement.
  return canvas as unknown as HTMLCanvasElement;
};

export const pdfImageToDomImage = (image: PdfImage): HTMLImageElement => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- PdfImage implements what Konva reads from HTMLImageElement.
  return image as unknown as HTMLImageElement;
};

export const domCanvasToPdfCanvas = (canvas: HTMLCanvasElement): PdfCanvas => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- On the server every Konva canvas is created by the pdf backend as a PdfCanvas.
  return canvas as unknown as PdfCanvas;
};
