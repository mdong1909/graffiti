import { formatPreviewPath } from "./paths";
import type { FileRow } from "./views";

/** The address of the picture of a file's first page, when something drew one. */
export const getFilePicturePath = ({ pdfId, hasPreview }: Pick<FileRow, "pdfId" | "hasPreview">) =>
  hasPreview ? formatPreviewPath(pdfId) : undefined;

/** A file's first page or the photo it is, or null when nothing drew one. */
export const getFilePicture = (file: FileRow) => {
  const path = getFilePicturePath(file);

  return path ? (
    <img src={path} alt="" loading="lazy" decoding="async" data-photo={file.isPhoto || undefined} />
  ) : null;
};
