// sort-imports-ignore
import "@graffiti/server/konva/pdf-backend.ts";
import { domCanvasToPdfCanvas, toPdfBytes } from "@graffiti/pdf-canvas/index";
import { withPdfFonts } from "@graffiti/server/pdf/fonts.ts";
import type { ContentImageMap } from "@graffiti/shared/content-renderer/content-renderer.ts";
import { renderContent } from "@graffiti/shared/content-renderer/render-content.ts";
import { renderField } from "@graffiti/shared/field-renderer/render-field.ts";
import type { EnvelopeContent } from "@graffiti/shared/records/rows.ts";
import { sortContentsForRender } from "@graffiti/shared/utils/envelope-content.ts";
import Konva from "konva";

import type { FieldWithSignature } from "../../../../db/types";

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
