import type { PDFPageProxy } from "pdfjs-dist";

export const drawPage = async (page: PDFPageProxy, scale: number) => {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  await page.render({ canvas, viewport }).promise;

  return canvas;
};
