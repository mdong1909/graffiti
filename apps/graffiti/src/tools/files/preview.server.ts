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
