import type { ContentImageMap } from "@graffiti/shared/content-renderer/content-renderer.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { PDF } from "@libpdf/core";
import { PDF as PDFDocument } from "@libpdf/core";
import { groupBy, unique } from "remeda";

import type { FieldWithSignature } from "../../../../db/types";
import { insertFieldInPDFV2 } from "./insert-field-in-pdf-v2.server";
import type { OverlayContent } from "./insert-field-in-pdf-v2.server";

type InsertPageOverlaysOptions = {
  pdfDoc: PDF;
  fields: Array<FieldWithSignature>;
  contents?: Array<OverlayContent>;
  images?: ContentImageMap;
};

export const insertPageOverlays = async ({
  pdfDoc,
  fields,
  contents = [],
  images,
}: InsertPageOverlaysOptions) => {
  const fieldsByPage = groupBy(fields, (field) => field.page);
  const contentsByPage = groupBy(contents, (content) => content.contentMeta.page);

  const pageNumbers = unique(
    [...Object.keys(fieldsByPage), ...Object.keys(contentsByPage)].map(Number),
  );

  for (const pageNumber of pageNumbers) {
    const page = pdfDoc.getPage(pageNumber - 1);

    if (!page) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Page ${pageNumber} does not exist`,
      });
    }

    const pageWidth = page.width;
    const pageHeight = page.height;

    const overlayBytes = await insertFieldInPDFV2({
      pageWidth,
      pageHeight,
      fields: fieldsByPage[pageNumber] ?? [],
      contents: contentsByPage[pageNumber] ?? [],
      images,
    });

    const overlayPdf = await PDFDocument.load(overlayBytes);

    const embeddedPage = await pdfDoc.embedPage(overlayPdf, 0);

    // Rotate the page to the orientation that the react-pdf renders on the frontend.
    let translateX = 0;
    let translateY = 0;

    switch (page.rotation) {
      case 0:
        break;
      case 90:
        translateX = pageHeight;
        translateY = 0;
        break;
      case 180:
        translateX = pageWidth;
        translateY = pageHeight;
        break;
      case 270:
        translateX = 0;
        translateY = pageWidth;
        break;
    }

    page.drawPage(embeddedPage, {
      x: translateX,
      y: translateY,
      rotate: {
        angle: page.rotation,
      },
    });
  }
};
