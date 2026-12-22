// sort-imports-ignore
import "../konva/pdf-backend";

import type { EnvelopeContent, FieldWithSignature } from "@graffiti/db/types";
import { domCanvasToPdfCanvas, toPdfBytes } from "@graffiti/pdf-canvas";
import Konva from "konva";

import type { ContentImageMap } from "../../universal/content-renderer/content-renderer";
import { renderContent } from "../../universal/content-renderer/render-content";
import { renderField } from "../../universal/field-renderer/render-field";
import { sortContentsForRender } from "../../utils/envelope-content";
import { withPdfFonts } from "./fonts";

export type OverlayContent = Pick<EnvelopeContent, "id" | "contentMeta" | "dataContentId">;

type InsertFieldInPDFV2Options = {
  pageWidth: number;
  pageHeight: number;
  fields: Array<FieldWithSignature>;
  contents?: Array<OverlayContent>;
  images?: ContentImageMap;
};

export const insertFieldInPDFV2 = async (options: InsertFieldInPDFV2Options) => {
  return await withPdfFonts(() => drawOverlay(options));
};

const drawOverlay = async ({
  pageWidth,
  pageHeight,
  fields,
  contents = [],
  images,
}: InsertFieldInPDFV2Options) => {
  const stage = new Konva.Stage({ width: pageWidth, height: pageHeight });

  try {
    const layer = new Konva.Layer({ listening: false });

    // Contents go first so they sit beneath the fields.
    for (const content of sortContentsForRender(
      contents,
      (content) => content.contentMeta.zIndex,
    )) {
      renderContent(
        {
          renderId: content.id,
          contentMeta: content.contentMeta,
          dataContentId: content.dataContentId,
        },
        {
          scale: 1,
          pageLayer: layer,
          pageWidth,
          pageHeight,
          mode: "export",
          images,
        },
      );
    }

    // Render the fields onto the layer.
    for (const field of fields) {
      renderField({
        scale: 1,
        field: {
          renderId: field.id,
          ...field,
          width: Number(field.width),
          height: Number(field.height),
          positionX: Number(field.positionX),
          positionY: Number(field.positionY),
        },
        translations: null,
        pageLayer: layer,
        pageWidth,
        pageHeight,
        mode: "export",
      });
    }

    stage.add(layer);

    const pdf = await toPdfBytes(domCanvasToPdfCanvas(layer.canvas._canvas));

    return pdf;
  } finally {
    stage.destroy();
  }
};
