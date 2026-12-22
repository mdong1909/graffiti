import { createCanvas } from "@napi-rs/canvas";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vite-plus/test";

import { createPdfCanvas } from "./canvas";
import { toPdfBytes } from "./to-pdf";

const rasterize = async (pdfBytes: Uint8Array) => {
  const doc = await pdfjs.getDocument({ data: pdfBytes.slice() }).promise;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 1 });
  const canvas = createCanvas(viewport.width, viewport.height);
  const context = canvas.getContext("2d");

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- @napi-rs/canvas implements what pdf.js draws on, but is typed apart from the DOM canvas.
  await page.render({ canvasContext: context as never, viewport, canvas: canvas as never }).promise;

  return (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data);
};

describe("pdf-canvas", () => {
  it("paints named and transparent colors, strokes and nested transforms where a browser canvas would", async () => {
    const canvas = createPdfCanvas(100, 100);
    const context = canvas.getContext("2d");

    context.save();
    context.translate(50, 50);
    context.beginPath();
    context.arc(0, 0, 30, 0, Math.PI * 2);
    context.fillStyle = "white";
    context.strokeStyle = "rgb(255, 0, 0)";
    context.lineWidth = 4;
    context.fill();
    context.stroke();
    context.restore();

    context.fillStyle = "transparent";
    context.fillRect(0, 0, 100, 100);

    context.globalAlpha = 0.5;
    context.fillStyle = "#0000ff";
    context.fillRect(0, 0, 10, 10);

    const pixel = await rasterize(await toPdfBytes(canvas));

    expect(pixel(50, 50)).toEqual([255, 255, 255, 255]);
    expect(pixel(50, 21)).toEqual([255, 0, 0, 255]);
    // A transparent fill must leave the white page alone.
    expect(pixel(2, 90)).toEqual([255, 255, 255, 255]);
    // Half-opacity blue over white.
    expect(pixel(5, 5)[2]).toBeGreaterThan(240);
    expect(pixel(5, 5)[0]).toBeGreaterThan(110);
    expect(pixel(5, 5)[0]).toBeLessThan(150);
  });

  it("throws on calls it cannot draw instead of silently skipping them", () => {
    const context = createPdfCanvas(10, 10).getContext("2d");

    expect(() => context.createLinearGradient()).toThrow("does not support");
  });
});
