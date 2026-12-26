import { formatPreviewPath, formatTilePicturePath } from "./paths";
import type { FileRow } from "./views";

/** The address of the picture of a file's first page, when something drew one. */
export const getFilePicturePath = ({ pdfId, hasPreview }: Pick<FileRow, "pdfId" | "hasPreview">) =>
  hasPreview ? formatPreviewPath(pdfId) : undefined;

type FilePictureOptions = {
  /** Only the part a `FileTile` shows. */
  isForTile?: boolean;
  /** It's what the page is opened for, so it loads before the page is laid out, not once it comes near the screen. */
  isUrgent?: boolean;
};

/** A file's first page or the photo it is, or null when nothing drew one. */
export const getFilePicture = (
  file: FileRow,
  { isForTile = false, isUrgent = false }: FilePictureOptions = {},
) => {
  const path = getFilePicturePath(file);

  return path ? (
    <img
      src={isForTile ? formatTilePicturePath(file.pdfId) : path}
      alt=""
      loading={isUrgent ? "eager" : "lazy"}
      fetchPriority={isUrgent ? "high" : undefined}
      decoding="async"
      data-photo={file.isPhoto || undefined}
    />
  ) : null;
};
