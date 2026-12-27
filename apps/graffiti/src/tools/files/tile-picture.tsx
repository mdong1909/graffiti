import { KeptPicture } from "./kept-picture";
import { formatTilePicturePath } from "./paths";
import type { FileRow } from "./views";

/** The part of a file's picture that its tile shows, or null when nothing drew one. */
export const getTilePicture = ({
  pdfId,
  hasPreview,
  isPhoto,
}: Pick<FileRow, "pdfId" | "hasPreview" | "isPhoto">) =>
  hasPreview ? <KeptPicture path={formatTilePicturePath(pdfId)} isPhoto={isPhoto} /> : null;
