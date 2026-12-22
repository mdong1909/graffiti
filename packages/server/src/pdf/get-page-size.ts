import { PDF_SIZE_A4_72PPI } from "@graffiti/shared/constants/pdf.ts";
import type { PDF } from "@libpdf/core";

const MIN_CERT_PAGE_WIDTH = 300;
const MIN_CERT_PAGE_HEIGHT = 300;

export const getLastPageDimensions = (pdfDoc: PDF): { width: number; height: number } => {
  const lastPage = pdfDoc.getPage(pdfDoc.getPageCount() - 1);

  if (!lastPage) {
    return PDF_SIZE_A4_72PPI;
  }

  const width = Math.round(lastPage.width);
  const height = Math.round(lastPage.height);

  if (width < MIN_CERT_PAGE_WIDTH || height < MIN_CERT_PAGE_HEIGHT) {
    return PDF_SIZE_A4_72PPI;
  }

  return { width, height };
};
