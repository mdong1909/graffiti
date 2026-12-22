import type { PdfContext } from "./context";
import { createContext } from "./context";
import { unsupported } from "./errors";

export type PdfCanvas = {
  width: number;
  height: number;
  style: Record<string, string>;
  getContext: (type: string) => PdfContext;
  toDataURL: () => string;
  toString: () => string;
};

export const createPdfCanvas = (width = 300, height = 300): PdfCanvas => {
  let currentWidth = width;
  let currentHeight = height;

  const context = createContext({
    getCanvas: () => canvas,
    getSize: () => ({ width: currentWidth, height: currentHeight }),
  });

  // Like a real canvas, resizing wipes everything drawn so far.
  const canvas: PdfCanvas = {
    get width() {
      return currentWidth;
    },
    set width(value: number) {
      currentWidth = value;
      context.reset();
    },
    get height() {
      return currentHeight;
    },
    set height(value: number) {
      currentHeight = value;
      context.reset();
    },
    style: {},
    getContext: (type) => {
      if (type !== "2d") {
        return unsupported(`getContext('${type}')`);
      }

      return context;
    },
    toDataURL: () => unsupported("toDataURL()"),
    toString: () => "[object HTMLCanvasElement]",
  };

  return canvas;
};
