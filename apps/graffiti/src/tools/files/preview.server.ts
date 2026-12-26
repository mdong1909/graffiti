import { cropWebp } from "@graffiti/server/images/crop-webp.ts";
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

/**
 * The part of a file's picture that its tile shows, a tenth of the bytes. It's cut the first time someone asks, then kept, so files
 * from before there were any get theirs too. The whole picture, which looks the same there, when it can't be cut.
 */
export const readTilePicture = async (previewKey: string, isPhoto: boolean) => {
  const storage = getStorageProvider();
  const key = getTilePictureKey(previewKey);
  const kept = await storage.getFile(key);

  if (kept) {
    return kept;
  }

  const picture = await storage.getFile(previewKey);

  try {
    const strip =
      picture &&
      (await cropWebp(picture, {
        width: TILE_WIDTH,
        getCrop: ({ width, height }) => {
          const shown = Math.min(height, Math.ceil(width * (isPhoto ? PHOTO_STRIP : PAGE_STRIP)));

          return {
            left: 0,
            top: isPhoto ? Math.floor((height - shown) / 2) : 0,
            width,
            height: shown,
          };
        },
      }));

    if (!strip) {
      return picture;
    }

    await storage.uploadFile({
      name: "tile.webp",
      type: PREVIEW_TYPE,
      body: strip,
      key,
    });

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
