import { formatDownloadPath } from "./paths";
import type { FileRow } from "./views";

/** Saves each file, a moment apart: a browser drops all but the last of several started at once. */
export const downloadFiles = async (files: ReadonlyArray<Pick<FileRow, "pdfId">>) => {
  for (const { pdfId } of files) {
    const link = document.createElement("a");

    link.href = formatDownloadPath(pdfId);
    link.download = "";
    link.click();

    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
  }
};
