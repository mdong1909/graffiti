import { PDF } from "@libpdf/core";

/**
 * The words of each page, in order: empty for one that is a picture, such as a scan. Null when the PDF can't be read,
 * as when it needs a password.
 */
export const readPdfPages = async (bytes: Uint8Array): Promise<Array<string> | null> => {
  try {
    const pdf = await PDF.load(bytes);

    if (pdf.isEncrypted && !pdf.isAuthenticated) {
      return null;
    }

    return pdf.getPages().map((page) => {
      try {
        // Postgres refuses a null character.
        return page.extractText().text.replaceAll("\0", "").trim();
      } catch {
        return "";
      }
    });
  } catch {
    return null;
  }
};
