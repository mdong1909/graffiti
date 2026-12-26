import type { EmbeddedFont, PDFImage } from "@libpdf/core";
import { PDF } from "@libpdf/core";
import { ops } from "@libpdf/core";

import type { PdfCanvas } from "./canvas";
import type { Resources } from "./context";
import type { Face } from "./fonts";
import type { PdfImage } from "./image";

/**
 * Write what was drawn on a canvas as a one-page vector PDF the size of the canvas.
 */
export const toPdfBytes = async (canvas: PdfCanvas): Promise<Uint8Array> => {
  const pdf = PDF.create();
  const page = pdf.addPage({ width: canvas.width, height: canvas.height });

  const fonts = new Map<string, { font: EmbeddedFont; name: string }>();
  const images = new Map<PdfImage, string>();
  const graphicsStates = new Map<string, string>();

  const resources: Resources = {
    getGraphicsState: (fillAlpha, strokeAlpha) => {
      const key = `${fillAlpha}/${strokeAlpha}`;
      let name = graphicsStates.get(key);

      if (!name) {
        name = page.registerExtGState(
          pdf.createExtGState({ fillOpacity: fillAlpha, strokeOpacity: strokeAlpha }),
        );
        graphicsStates.set(key, name);
      }

      return name;
    },
    getFont: (face: Face) => {
      let entry = fonts.get(face.file);

      if (!entry) {
        const font = pdf.embedFont(face.bytes);

        entry = { font, name: page.registerFont(font) };
        fonts.set(face.file, entry);
      }

      return entry;
    },
    getImage: (image) => {
      let name = images.get(image);

      if (!name) {
        const embedded: PDFImage =
          image.format === "png" ? pdf.embedPng(image.bytes) : pdf.embedJpeg(image.bytes);

        name = page.registerImage(embedded);
        images.set(image, name);
      }

      return name;
    },
  };

  const operators = [ops.pushGraphicsState(), ops.concatMatrix(1, 0, 0, -1, 0, canvas.height)];

  for (const command of canvas.getContext("2d").getCommands()) {
    if (typeof command === "function") {
      operators.push(...command(resources));
    } else {
      operators.push(command);
    }
  }

  operators.push(ops.popGraphicsState());

  page.drawOperators(operators);

  // Each page is its own PDF, so whole fonts would be copied into the signed document once per page.
  return await pdf.save({ subsetFonts: true });
};
