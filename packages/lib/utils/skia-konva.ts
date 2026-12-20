import type { Canvas, Image } from '@documenso/skia-canvas';

// Konva is typed against DOM elements, but on the server it runs on skia-canvas objects that
// implement the parts Konva uses (see server-only/konva/skia-backend.ts). These are the only
// places the two type worlds meet.

export const skiaImageToDomImage = (image: Image): HTMLImageElement => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- skia-canvas Image implements what Konva reads from HTMLImageElement.
  return image as unknown as HTMLImageElement;
};

export const skiaCanvasToDomCanvas = (canvas: Canvas): HTMLCanvasElement => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- skia-canvas Canvas implements what Konva reads from HTMLCanvasElement.
  return canvas as unknown as HTMLCanvasElement;
};

export const domCanvasToSkiaCanvas = (canvas: HTMLCanvasElement): Canvas => {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- On the server every Konva canvas is created by skia-backend as a skia-canvas Canvas.
  return canvas as unknown as Canvas;
};
