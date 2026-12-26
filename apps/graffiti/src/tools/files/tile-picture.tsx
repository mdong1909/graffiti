import { formatTilePicturePath } from "./paths";
import type { FileRow } from "./views";

/** The part of a file's picture that its tile shows, or null when nothing drew one. */
export const getTilePicture = ({
  pdfId,
  hasPreview,
  isPhoto,
}: Pick<FileRow, "pdfId" | "hasPreview" | "isPhoto">) =>
  hasPreview ? (
    <img
      src={formatTilePicturePath(pdfId)}
      alt=""
      loading="lazy"
      decoding="async"
      data-photo={isPhoto || undefined}
    />
  ) : null;
