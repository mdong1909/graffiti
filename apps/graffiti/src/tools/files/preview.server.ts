import { transformImage } from "@graffiti/server/images/images.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";

import type { UploadParts } from "./add-file.server";
import { MAX_PREVIEW_BYTES, PREVIEW_WIDTH } from "./preview";

export const PREVIEW_TYPE = "image/webp";

/**
 * Stores the picture of a PDF's first page that the uploader's browser drew, and gives its key. Null when there is none,
 * or it isn't a picture: the PDF is what matters, so a bad picture never fails its upload.
 */
export const storePreview = async (picture: File | null): Promise<string | null> => {
  if (!picture || picture.size === 0 || picture.size > MAX_PREVIEW_BYTES) {
    return null;
  }

  return await drawPreview(new Uint8Array(await picture.arrayBuffer()));
};

/** Stores a small copy of a picture for its file's tile, and gives its key. Null when it can't be drawn. */
export const drawPreview = async (picture: Uint8Array): Promise<string | null> => {
  try {
    // Drawn again here, so what is stored is only ever a picture, whatever was sent.
    const body = await transformImage(picture, {
      transform: {
        width: PREVIEW_WIDTH,
        fit: "scale-down",
      },
      output: {
        format: PREVIEW_TYPE,
        quality: 80,
      },
    });

    const { key } = await getStorageProvider().uploadFile({
      name: "preview.webp",
      type: PREVIEW_TYPE,
      body,
    });

    return key;
  } catch (error) {
    logger.warn({ err: error }, "Failed to store a file's preview");

    return null;
  }
};

/** Beside the picture it was cut from, so it needs no column and goes when that does. */
export const getTilePictureKey = (previewKey: string) => `${previewKey}.tile`;

/** Sharp on a phone's screen, with 3 pixels to a point, and on a wide one. */
const TILE_WIDTH = 640;

// What `FileTile` shows, for its width: a strip of 7 by 2, of a photo's middle, or from near the top of a page. Change them together.
const PHOTO_STRIP = 2 / 7;
const PAGE_STRIP = 0.36;

type TilePictureOptions = {
  previewKey: string;
  isPhoto: boolean;
  /** False once the file is gone for good. Asked after the strip is stored, so none is left behind. */
  isStillThere: () => Promise<boolean>;
};

/**
 * The part of a file's picture that its tile shows, a tenth of the bytes. It's cut the first time someone asks, then kept: each cut
 * is billed, and files from before there were any get theirs too. The whole picture, which looks the same there, when it can't be cut.
 */
export const readTilePicture = async ({
  previewKey,
  isPhoto,
  isStillThere,
}: TilePictureOptions) => {
  const storage = getStorageProvider();
  const key = getTilePictureKey(previewKey);
  const kept = await storage.getFile(key);

  if (kept) {
    return kept;
  }

  const picture = await storage.getFile(previewKey);

  if (!picture) {
    return null;
  }

  try {
    const strip = await transformImage(picture, {
      transform: {
        width: TILE_WIDTH,
        height: Math.ceil(TILE_WIDTH * (isPhoto ? PHOTO_STRIP : PAGE_STRIP)),
        fit: "cover",
        gravity: isPhoto ? undefined : "top",
      },
      output: {
        format: PREVIEW_TYPE,
        quality: 80,
      },
    });

    await storage.uploadFile({
      name: "tile.webp",
      type: PREVIEW_TYPE,
      body: strip,
      key,
    });

    if (!(await isStillThere())) {
      await storage.deleteFile(key);
    }

    return strip;
  } catch (error) {
    logger.warn({ err: error }, "Failed to cut a file's picture for its tile");

    return picture;
  }
};

type FormPart = string | File | Array<string | File> | null | undefined;

/** What came with the PDF in an upload, by its field's name. */
export const readUploadParts = (getPart: (name: keyof UploadParts) => FormPart): UploadParts => {
  const [preview, sample, text] = [getPart("preview"), getPart("sample"), getPart("text")];

  return {
    preview: preview instanceof File ? preview : null,
    sample: sample instanceof File ? sample : null,
    text: text instanceof File ? text : null,
  };
};
