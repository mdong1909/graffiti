import { preparePdf } from "../esignature/viewer/pdf-bytes";
import { isBeingSigned } from "./file-status";
import { formatPdfPath } from "./paths";
import type { BriefFileRow } from "./views";

/** What starts loading a file that's about to be opened, or undefined when there's nothing to load early. */
export const getFilePreparation = (file: BriefFileRow) =>
  // One being signed shows signing's own copy instead, and a locked bid shows nothing.
  isBeingSigned(file) || file.isPhoto || file.lockedUntil !== null
    ? undefined
    : () => preparePdf(formatPdfPath(file.pdfId));
