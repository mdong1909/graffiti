import { PDF } from "@libpdf/core";

import type { FieldWithSignature } from "../../../../db/types";
import { insertPageOverlays } from "./insert-page-overlay.server";

type GeneratePartialSignedPdfOptions = {
  pdfData: Uint8Array;
  fields: Array<FieldWithSignature>;
};

/**
 * Generates a PDF with all currently-inserted fields burned
 * in. Used to serve partially signed envelopes during the
 * `PENDING` window before the seal job has had a chance to produce the final
 * sealed PDF.
 *
 * No PKI signature, no certificate page, no audit log appendix - this is a
 * preview of the in-progress envelope, not a final executed document.
 */
export const generatePartialSignedPdf = async ({
  pdfData,
  fields,
}: GeneratePartialSignedPdfOptions) => {
  const pdfDoc = await PDF.load(pdfData);

  pdfDoc.flattenAll();
  pdfDoc.upgradeVersion("1.7");

  await insertPageOverlays({ pdfDoc, fields });

  pdfDoc.flattenAll();

  return await pdfDoc.save({ useXRefStream: true });
};
