import type { ContentImageMap } from "@graffiti/shared/content-renderer/content-renderer.ts";
import { PDF } from "@libpdf/core";

import type { FieldWithSignature } from "../../../../db/types";
import { loadContentImages } from "../editor/load-content-images.server";
import type { OverlayContent } from "./insert-field-in-pdf-v2.server";
import { insertPageOverlays } from "./insert-page-overlay.server";

type GeneratePartialSignedPdfOptions = {
  pdfData: Uint8Array;
  fields: Array<FieldWithSignature>;
  contents?: Array<OverlayContent>;
  images?: ContentImageMap;
};

/**
 * Generates a PDF with all currently-inserted fields (and the authored
 * contents) burned in. Used to serve partially signed envelopes during the
 * `PENDING` window before the seal job has had a chance to produce the final
 * sealed PDF.
 *
 * No PKI signature, no certificate page, no audit log appendix - this is a
 * preview of the in-progress envelope, not a final executed document.
 */
export const generatePartialSignedPdf = async ({
  pdfData,
  fields,
  contents = [],
  images: preloadedImages,
}: GeneratePartialSignedPdfOptions) => {
  const pdfDoc = await PDF.load(pdfData);

  pdfDoc.flattenAll();
  pdfDoc.upgradeVersion("1.7");

  const images = preloadedImages ?? (await loadContentImages(contents));

  await insertPageOverlays({ pdfDoc, fields, contents, images });

  pdfDoc.flattenAll();

  return await pdfDoc.save({ useXRefStream: true });
};
