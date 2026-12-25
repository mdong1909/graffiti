import { transformImage } from "@graffiti/server/images/images.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { PhotoType } from "@graffiti/shared/files/file-types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";

/** Enough to read a meter or a label on it, and a fraction of what a phone takes. */
const MAX_PHOTO_SIZE = 4096;

/**
 * The photo drawn again the right way up. What the phone wrote in it, where it was taken included, is gone, and so is
 * anything hidden in the file. An iPhone's HEIC becomes a JPEG, because most browsers can't show one.
 */
export const redrawPhoto = async (
  bytes: Uint8Array,
  type: PhotoType | "image/heic",
): Promise<{ bytes: Uint8Array; type: PhotoType }> => {
  const format = type === "image/heic" ? "image/jpeg" : type;

  try {
    const redrawn = await transformImage(bytes, {
      transform: {
        width: MAX_PHOTO_SIZE,
        height: MAX_PHOTO_SIZE,
        fit: "scale-down",
      },
      output: {
        format,
        quality: 88,
      },
    });

    return { bytes: redrawn, type: format };
  } catch (error) {
    logger.warn({ err: error, type }, "Failed to redraw a photo");

    throw new AppError("INVALID_REQUEST", {
      message: "The photo can't be read",
      userMessage: "This photo couldn’t be read. Save it as a JPEG and try again.",
      statusCode: 422,
    });
  }
};
