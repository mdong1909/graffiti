import { formatPreviewPath } from "./paths";
import type { FileRow } from "./views";

/** A file's first page, or null when nothing drew one. */
export const getFilePicture = ({ pdfId, hasPreview }: FileRow) =>
  hasPreview ? <img src={formatPreviewPath(pdfId)} alt="" loading="lazy" decoding="async" /> : null;
