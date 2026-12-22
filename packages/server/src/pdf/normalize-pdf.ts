import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { PDF } from "@libpdf/core";

export const normalizePdf = async (
  pdf: Buffer,
  options: { flattenForm?: boolean } = {},
): Promise<{ pdf: Buffer; pageCount: number }> => {
  const shouldFlattenForm = options.flattenForm ?? true;

  const pdfDoc = await PDF.load(pdf).catch((error: unknown) => {
    logger.error(
      `PDF normalization error: ${error instanceof Error ? error.message : String(error)}`,
    );

    throw new AppError("INVALID_DOCUMENT_FILE", {
      message: "The document is not a valid PDF or is password protected",
    });
  });

  if (pdfDoc.isEncrypted) {
    if (!pdfDoc.isAuthenticated) {
      throw new AppError("INVALID_DOCUMENT_FILE", {
        message: "The document is password protected",
      });
    }

    pdfDoc.removeProtection({ ignorePermissions: true });
  }

  pdfDoc.flattenLayers();

  const form = pdfDoc.getForm();

  if (shouldFlattenForm && form) {
    form.flatten();
    pdfDoc.flattenAnnotations();
  }

  const normalizedPdfBytes = await pdfDoc.save();

  return {
    pdf: Buffer.from(normalizedPdfBytes),
    pageCount: pdfDoc.getPageCount(),
  };
};
