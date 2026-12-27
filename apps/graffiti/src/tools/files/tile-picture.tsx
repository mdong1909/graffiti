import { FileTileImage } from "@graffiti/ui/files/FileTile";

import { isPictureKept, keepPicture } from "./kept-pictures";
import { formatTilePicturePath } from "./paths";
import type { FileRow } from "./views";

/** The part of a file's picture that its tile shows, or null when nothing drew one. */
export const getTilePicture = ({
  pdfId,
  hasPreview,
  isPhoto,
}: Pick<FileRow, "pdfId" | "hasPreview" | "isPhoto">) => {
  if (!hasPreview) {
    return null;
  }

  const src = formatTilePicturePath(pdfId);

  return (
    <FileTileImage
      src={src}
      isPhoto={isPhoto}
      isCached={isPictureKept(src)}
      onReady={keepPicture}
    />
  );
};
